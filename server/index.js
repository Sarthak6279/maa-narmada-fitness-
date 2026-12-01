import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db, dbPath, hashPassword, seedIfEmpty } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
seedIfEmpty();

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

function todayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function nowTimeStr() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + Number(days));
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function nextMemberCode() {
  const rows = db.prepare('SELECT member_code FROM members ORDER BY id DESC LIMIT 1').all();
  if (!rows.length) return 'MNF-001';
  const last = rows[0].member_code;
  const num = parseInt(last.replace(/\D/g, ''), 10) || 0;
  return `MNF-${String(num + 1).padStart(3, '0')}`;
}

function nextReceiptNo() {
  const rows = db.prepare('SELECT receipt_no FROM payments ORDER BY id DESC LIMIT 1').all();
  if (!rows.length) return 'MNF-REC-0001';
  const last = rows[0].receipt_no;
  const num = parseInt(last.replace(/\D/g, ''), 10) || 0;
  return `MNF-REC-${String(num + 1).padStart(4, '0')}`;
}

function computeMemberState(member) {
  const today = todayStr();
  if (member.status === 'frozen') return 'frozen';
  if (member.end_date < today) return 'expired';
  const diffMs = new Date(`${member.end_date}T00:00:00`) - new Date(`${today}T00:00:00`);
  const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  if (daysLeft <= 7) return 'expiring';
  return 'active';
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, gym: 'Maa Narmada Fitness', date: todayStr() });
});

// Local LAN IPv4 addresses for phone-scannable Gate QR
app.get('/api/network-info', (_req, res) => {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push({ name, address: net.address });
      }
    }
  }
  res.json({ port: PORT, ips });
});

// Admin Authentication
const sessions = new Map();

function getSession(req) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) return null;
  return sessions.get(token) || null;
}

function requireAuth(req, res, next) {
  const session = getSession(req);
  if (!session) return res.status(401).json({ error: 'Admin login required' });
  req.admin = session;
  next();
}

app.post('/api/auth/login', (req, res) => {
  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '');

  const storedUser = db.prepare("SELECT value FROM settings WHERE key = 'admin_username'").get()?.value || 'admin';
  const storedHash = db.prepare("SELECT value FROM settings WHERE key = 'admin_password_hash'").get()?.value;

  if (username !== storedUser || hashPassword(password) !== storedHash) {
    return res.status(401).json({ error: 'Invalid Admin Login ID or Password' });
  }

  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, { username, createdAt: Date.now() });
  res.json({ token, username });
});

app.get('/api/auth/me', (req, res) => {
  const session = getSession(req);
  if (!session) return res.status(401).json({ error: 'Not authenticated' });
  res.json({ username: session.username });
});

app.post('/api/auth/logout', (req, res) => {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (token) sessions.delete(token);
  res.json({ ok: true });
});

app.put('/api/auth/credentials', requireAuth, (req, res) => {
  const { current_password, new_username, new_password } = req.body;
  const storedHash = db.prepare("SELECT value FROM settings WHERE key = 'admin_password_hash'").get()?.value;
  if (hashPassword(String(current_password || '')) !== storedHash) {
    return res.status(400).json({ error: 'Current password is incorrect' });
  }
  if (!new_username || !String(new_username).trim()) {
    return res.status(400).json({ error: 'Login ID cannot be empty' });
  }
  const upsert = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  upsert.run('admin_username', String(new_username).trim());
  if (new_password && String(new_password).trim().length >= 4) {
    upsert.run('admin_password_hash', hashPassword(String(new_password).trim()));
  }
  res.json({ ok: true, username: String(new_username).trim() });
});

// Dashboard Summary
app.get('/api/dashboard', (_req, res) => {
  const today = todayStr();
  const monthPrefix = today.slice(0, 7);

  const members = db.prepare(`
    SELECT m.*, p.name AS plan_name, t.name AS trainer_name
    FROM members m
    LEFT JOIN plans p ON m.plan_id = p.id
    LEFT JOIN trainers t ON m.trainer_id = t.id
    ORDER BY m.id DESC
  `).all();

  let activeCount = 0;
  let expiringCount = 0;
  let expiredCount = 0;
  let frozenCount = 0;
  let totalPendingDue = 0;

  const expiringMembers = [];
  const expiredMembers = [];
  const dueMembers = [];

  for (const m of members) {
    const state = computeMemberState(m);
    const diffMs = new Date(`${m.end_date}T00:00:00`) - new Date(`${today}T00:00:00`);
    const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    const enriched = { ...m, computed_status: state, days_left: daysLeft };

    if (state === 'active') activeCount++;
    else if (state === 'expiring') {
      activeCount++;
      expiringCount++;
      expiringMembers.push(enriched);
    } else if (state === 'expired') {
      expiredCount++;
      expiredMembers.push(enriched);
    } else if (state === 'frozen') {
      frozenCount++;
    }

    if (Number(m.balance_due) > 0) {
      totalPendingDue += Number(m.balance_due);
      dueMembers.push(enriched);
    }
  }

  const todayCheckins = db.prepare('SELECT COUNT(*) AS count FROM attendance WHERE date = ?').get(today).count;
  const todayRevenue = db.prepare('SELECT COALESCE(SUM(amount), 0) AS total FROM payments WHERE payment_date = ?').get(today).total;
  const monthRevenue = db.prepare("SELECT COALESCE(SUM(amount), 0) AS total FROM payments WHERE payment_date LIKE ?").get(`${monthPrefix}%`).total;
  const monthExpenses = db.prepare("SELECT COALESCE(SUM(amount), 0) AS total FROM expenses WHERE expense_date LIKE ?").get(`${monthPrefix}%`).total;
  const openEnquiries = db.prepare("SELECT COUNT(*) AS count FROM enquiries WHERE status IN ('New', 'Follow-up')").get().count;

  // Last 7 days attendance & revenue trend
  const trend = [];
  for (let i = 6; i >= 0; i--) {
    const d = addDays(today, -i);
    const checkins = db.prepare('SELECT COUNT(*) AS c FROM attendance WHERE date = ?').get(d).c;
    const rev = db.prepare('SELECT COALESCE(SUM(amount), 0) AS r FROM payments WHERE payment_date = ?').get(d).r;
    trend.push({ date: d, label: d.slice(5), checkins, revenue: rev });
  }

  const paymentModes = db.prepare(`
    SELECT payment_mode, COALESCE(SUM(amount), 0) AS total
    FROM payments
    WHERE payment_date LIKE ?
    GROUP BY payment_mode
  `).all(`${monthPrefix}%`);

  res.json({
    stats: {
      totalMembers: members.length,
      activeCount,
      expiringCount,
      expiredCount,
      frozenCount,
      todayCheckins,
      todayRevenue,
      monthRevenue,
      monthExpenses,
      netProfit: monthRevenue - monthExpenses,
      totalPendingDue,
      openEnquiries
    },
    expiringMembers: expiringMembers.sort((a, b) => a.days_left - b.days_left),
    expiredMembers: expiredMembers.slice(0, 8),
    dueMembers,
    trend,
    paymentModes
  });
});

// Members CRUD
app.get('/api/members', (req, res) => {
  const { q = '', status = 'all', batch = 'all' } = req.query;
  const today = todayStr();

  const rows = db.prepare(`
    SELECT m.*, p.name AS plan_name, p.duration_days AS plan_duration, p.price AS plan_price, t.name AS trainer_name
    FROM members m
    LEFT JOIN plans p ON m.plan_id = p.id
    LEFT JOIN trainers t ON m.trainer_id = t.id
    ORDER BY m.id DESC
  `).all();

  const search = String(q).trim().toLowerCase();
  const enriched = rows.map((m) => {
    const computed_status = computeMemberState(m);
    const diffMs = new Date(`${m.end_date}T00:00:00`) - new Date(`${today}T00:00:00`);
    const days_left = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    return { ...m, computed_status, days_left };
  }).filter((m) => {
    if (status !== 'all' && m.computed_status !== status) return false;
    if (batch !== 'all' && m.batch !== batch) return false;
    if (search) {
      const hay = `${m.member_code} ${m.name} ${m.phone} ${m.locker_no}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  res.json(enriched);
});

app.get('/api/members/:id', (req, res) => {
  const member = db.prepare(`
    SELECT m.*, p.name AS plan_name, t.name AS trainer_name
    FROM members m
    LEFT JOIN plans p ON m.plan_id = p.id
    LEFT JOIN trainers t ON m.trainer_id = t.id
    WHERE m.id = ?
  `).get(req.params.id);

  if (!member) return res.status(404).json({ error: 'Member not found' });

  const payments = db.prepare(`
    SELECT pay.*, p.name AS plan_name
    FROM payments pay
    LEFT JOIN plans p ON pay.plan_id = p.id
    WHERE pay.member_id = ?
    ORDER BY pay.id DESC
  `).all(req.params.id);

  const attendance = db.prepare('SELECT * FROM attendance WHERE member_id = ? ORDER BY date DESC, id DESC LIMIT 30').all(req.params.id);
  const measurements = db.prepare('SELECT * FROM measurements WHERE member_id = ? ORDER BY recorded_date DESC, id DESC').all(req.params.id);

  res.json({
    ...member,
    computed_status: computeMemberState(member),
    payments,
    attendance,
    measurements
  });
});

app.post('/api/members', (req, res) => {
  const body = req.body;
  if (!body.name || !body.phone || !body.plan_id) {
    return res.status(400).json({ error: 'Name, phone, and plan are required' });
  }

  const plan = db.prepare('SELECT * FROM plans WHERE id = ?').get(body.plan_id);
  if (!plan) return res.status(400).json({ error: 'Invalid plan' });

  const member_code = body.member_code || nextMemberCode();
  const start_date = body.start_date || todayStr();
  const end_date = body.end_date || addDays(start_date, plan.duration_days);

  const admissionFee = Number(body.admission_fee || 0);
  const discount = Number(body.discount || 0);
  const total_fee = Math.max(0, Number(plan.price) + admissionFee - discount);
  const amount_paid = Number(body.amount_paid ?? total_fee);
  const balance_due = Math.max(0, total_fee - amount_paid);

  const info = db.prepare(`
    INSERT INTO members (
      member_code, name, phone, age, gender, blood_group, emergency_contact, address,
      batch, goal, health_notes, plan_id, trainer_id, start_date, end_date, status,
      total_fee, amount_paid, balance_due, locker_no
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?)
  `).run(
    member_code,
    body.name.trim(),
    body.phone.trim(),
    body.age ? Number(body.age) : null,
    body.gender || 'Male',
    body.blood_group || '',
    body.emergency_contact || '',
    body.address || '',
    body.batch || 'Morning',
    body.goal || 'General Fitness',
    body.health_notes || '',
    plan.id,
    body.trainer_id ? Number(body.trainer_id) : null,
    start_date,
    end_date,
    total_fee,
    amount_paid,
    balance_due,
    body.locker_no || ''
  );

  const memberId = info.lastInsertRowid;

  if (amount_paid > 0) {
    db.prepare(`
      INSERT INTO payments (receipt_no, member_id, plan_id, amount, discount, payment_mode, payment_type, payment_date, notes)
      VALUES (?, ?, ?, ?, ?, ?, 'Admission', ?, ?)
    `).run(
      nextReceiptNo(),
      memberId,
      plan.id,
      amount_paid,
      discount,
      body.payment_mode || 'UPI',
      todayStr(),
      body.payment_notes || `New admission (${plan.name})`
    );
  }

  const created = db.prepare('SELECT * FROM members WHERE id = ?').get(memberId);
  res.status(201).json(created);
});

app.put('/api/members/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM members WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Member not found' });

  const b = req.body;
  db.prepare(`
    UPDATE members SET
      name = ?, phone = ?, age = ?, gender = ?, blood_group = ?, emergency_contact = ?,
      address = ?, batch = ?, goal = ?, health_notes = ?, trainer_id = ?, locker_no = ?, status = ?
    WHERE id = ?
  `).run(
    b.name ?? existing.name,
    b.phone ?? existing.phone,
    b.age !== undefined ? (b.age ? Number(b.age) : null) : existing.age,
    b.gender ?? existing.gender,
    b.blood_group ?? existing.blood_group,
    b.emergency_contact ?? existing.emergency_contact,
    b.address ?? existing.address,
    b.batch ?? existing.batch,
    b.goal ?? existing.goal,
    b.health_notes ?? existing.health_notes,
    b.trainer_id !== undefined ? (b.trainer_id ? Number(b.trainer_id) : null) : existing.trainer_id,
    b.locker_no ?? existing.locker_no,
    b.status ?? existing.status,
    req.params.id
  );

  res.json(db.prepare('SELECT * FROM members WHERE id = ?').get(req.params.id));
});

app.post('/api/members/:id/renew', (req, res) => {
  const member = db.prepare('SELECT * FROM members WHERE id = ?').get(req.params.id);
  if (!member) return res.status(404).json({ error: 'Member not found' });

  const plan = db.prepare('SELECT * FROM plans WHERE id = ?').get(req.body.plan_id || member.plan_id);
  if (!plan) return res.status(400).json({ error: 'Invalid plan' });

  const today = todayStr();
  const baseDate = member.end_date >= today ? member.end_date : today;
  const newStart = req.body.start_date || baseDate;
  const newEnd = addDays(newStart, plan.duration_days);

  const discount = Number(req.body.discount || 0);
  const fee = Math.max(0, Number(plan.price) - discount);
  const paid = Number(req.body.amount_paid ?? fee);
  const newBalance = Math.max(0, Number(member.balance_due) + fee - paid);

  db.prepare(`
    UPDATE members SET
      plan_id = ?, start_date = ?, end_date = ?, status = 'active',
      total_fee = total_fee + ?, amount_paid = amount_paid + ?, balance_due = ?
    WHERE id = ?
  `).run(plan.id, newStart, newEnd, fee, paid, newBalance, member.id);

  let receipt = null;
  if (paid > 0) {
    const receiptNo = nextReceiptNo();
    db.prepare(`
      INSERT INTO payments (receipt_no, member_id, plan_id, amount, discount, payment_mode, payment_type, payment_date, notes)
      VALUES (?, ?, ?, ?, ?, ?, 'Renewal', ?, ?)
    `).run(receiptNo, member.id, plan.id, paid, discount, req.body.payment_mode || 'UPI', today, req.body.notes || `Renewed ${plan.name}`);
    receipt = receiptNo;
  }

  res.json({ member: db.prepare('SELECT * FROM members WHERE id = ?').get(member.id), receipt_no: receipt });
});

app.delete('/api/members/:id', (req, res) => {
  db.prepare('DELETE FROM members WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// Measurements
app.post('/api/members/:id/measurements', (req, res) => {
  const { weight_kg, height_cm, chest_in, waist_in, arms_in, notes, recorded_date } = req.body;
  let bmi = null;
  if (weight_kg && height_cm) {
    const hM = Number(height_cm) / 100;
    bmi = Number((Number(weight_kg) / (hM * hM)).toFixed(1));
  }
  const info = db.prepare(`
    INSERT INTO measurements (member_id, recorded_date, weight_kg, height_cm, bmi, chest_in, waist_in, arms_in, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    req.params.id,
    recorded_date || todayStr(),
    weight_kg ? Number(weight_kg) : null,
    height_cm ? Number(height_cm) : null,
    bmi,
    chest_in ? Number(chest_in) : null,
    waist_in ? Number(waist_in) : null,
    arms_in ? Number(arms_in) : null,
    notes || ''
  );
  res.status(201).json(db.prepare('SELECT * FROM measurements WHERE id = ?').get(info.lastInsertRowid));
});

// Attendance Register
app.get('/api/attendance', (req, res) => {
  const date = req.query.date || todayStr();
  const rows = db.prepare(`
    SELECT a.*, m.member_code, m.name, m.phone, m.end_date, m.status AS member_status, m.balance_due
    FROM attendance a
    JOIN members m ON a.member_id = m.id
    WHERE a.date = ?
    ORDER BY a.id DESC
  `).all(date);
  res.json(rows);
});

app.post('/api/attendance/check-in', (req, res) => {
  const { member_id, batch, notes } = req.body;
  const member = db.prepare('SELECT * FROM members WHERE id = ?').get(member_id);
  if (!member) return res.status(404).json({ error: 'Member not found' });

  const today = todayStr();
  const existingOpen = db.prepare("SELECT * FROM attendance WHERE member_id = ? AND date = ? AND check_out_time = ''").get(member_id, today);
  if (existingOpen) {
    return res.status(400).json({ error: `${member.name} is already checked in today at ${existingOpen.check_in_time}` });
  }

  const info = db.prepare(`
    INSERT INTO attendance (member_id, date, check_in_time, check_out_time, batch, notes)
    VALUES (?, ?, ?, '', ?, ?)
  `).run(member_id, today, nowTimeStr(), batch || member.batch, notes || '');

  const row = db.prepare(`
    SELECT a.*, m.member_code, m.name, m.phone, m.end_date, m.balance_due
    FROM attendance a
    JOIN members m ON a.member_id = m.id
    WHERE a.id = ?
  `).get(info.lastInsertRowid);

  res.status(201).json(row);
});

app.post('/api/attendance/:id/check-out', (req, res) => {
  db.prepare('UPDATE attendance SET check_out_time = ? WHERE id = ?').run(nowTimeStr(), req.params.id);
  res.json(db.prepare('SELECT * FROM attendance WHERE id = ?').get(req.params.id));
});

// QR Scan Check-In / Check-Out (supports "MNF:MNF-001", "MNF-001", or phone)
app.post('/api/attendance/qr-check-in', (req, res) => {
  const raw = String(req.body?.code || '').trim();
  if (!raw) return res.status(400).json({ error: 'Empty QR code' });

  const cleanCode = raw.toUpperCase().startsWith('MNF:') ? raw.slice(4).trim() : raw;
  const member = db.prepare(`
    SELECT m.*, p.name AS plan_name
    FROM members m
    LEFT JOIN plans p ON m.plan_id = p.id
    WHERE UPPER(m.member_code) = UPPER(?) OR m.phone = ?
  `).get(cleanCode, cleanCode);

  if (!member) {
    return res.status(404).json({ error: `No member found for QR "${cleanCode}"` });
  }

  const today = todayStr();
  const computed_status = computeMemberState(member);
  const existingOpen = db.prepare("SELECT * FROM attendance WHERE member_id = ? AND date = ? AND check_out_time = ''").get(member.id, today);

  if (existingOpen) {
    const outTime = nowTimeStr();
    db.prepare('UPDATE attendance SET check_out_time = ? WHERE id = ?').run(outTime, existingOpen.id);
    const updated = db.prepare('SELECT * FROM attendance WHERE id = ?').get(existingOpen.id);
    return res.json({
      action: 'check_out',
      message: `${member.name} (${member.member_code}) checked out at ${outTime}`,
      member: { ...member, computed_status },
      attendance: updated
    });
  }

  const inTime = nowTimeStr();
  const info = db.prepare(`
    INSERT INTO attendance (member_id, date, check_in_time, check_out_time, batch, notes)
    VALUES (?, ?, ?, '', ?, 'QR Scan')
  `).run(member.id, today, inTime, member.batch);

  const created = db.prepare('SELECT * FROM attendance WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({
    action: 'check_in',
    message: `${member.name} (${member.member_code}) checked in at ${inTime}`,
    member: { ...member, computed_status },
    attendance: created
  });
});

// Lookup permanently bound member for a phone/device
app.get('/api/attendance/kiosk-device', (req, res) => {
  const deviceId = String(req.query.device_id || '').trim();
  if (!deviceId) return res.json({ bound: false });

  const member = db.prepare(`
    SELECT m.*, p.name AS plan_name
    FROM members m
    LEFT JOIN plans p ON m.plan_id = p.id
    WHERE m.bound_device_id = ?
  `).get(deviceId);

  if (!member) return res.json({ bound: false });

  const today = todayStr();
  const openAttendance = db.prepare("SELECT * FROM attendance WHERE member_id = ? AND date = ? AND check_out_time = ''").get(member.id, today);
  const completedToday = db.prepare("SELECT * FROM attendance WHERE member_id = ? AND date = ? AND check_out_time != '' ORDER BY id DESC LIMIT 1").get(member.id, today);

  res.json({
    bound: true,
    member: {
      id: member.id,
      member_code: member.member_code,
      name: member.name,
      batch: member.batch,
      plan_name: member.plan_name,
      end_date: member.end_date,
      computed_status: computeMemberState(member)
    },
    openAttendance: openAttendance || null,
    completedToday: completedToday || null
  });
});

// Admin reset device binding (if member changes phone)
app.post('/api/members/:id/reset-device', requireAuth, (req, res) => {
  db.prepare("UPDATE members SET bound_device_id = '' WHERE id = ?").run(req.params.id);
  res.json({ ok: true });
});

// Anti-Proxy Self-Service Kiosk Check-In / Check-Out with Permanent Phone Binding
app.post('/api/attendance/kiosk-check-in', (req, res) => {
  const identifier = String(req.body?.identifier || '').trim();
  const phoneLast4 = String(req.body?.phone_last4 || '').trim();
  const deviceId = String(req.body?.device_id || '').trim();

  if (!deviceId) return res.status(400).json({ error: 'Device verification missing. Please reload the page.' });

  // 1. Check if this phone is already permanently bound to a member
  let member = db.prepare(`
    SELECT m.*, p.name AS plan_name
    FROM members m
    LEFT JOIN plans p ON m.plan_id = p.id
    WHERE m.bound_device_id = ?
  `).get(deviceId);

  if (member) {
    // If they tried to pass a different identifier from an already-bound phone, block it
    if (identifier) {
      const digits = identifier.replace(/\D/g, '');
      const matchesBound = digits.length >= 10
        ? member.phone === digits.slice(-10)
        : member.member_code.toUpperCase() === identifier.toUpperCase();
      if (!matchesBound) {
        return res.status(403).json({
          error: `This phone is permanently linked to ${member.name} (${member.member_code}). It cannot be used for another member.`
        });
      }
    }
  } else {
    // 2. First time on this phone: verify member by phone or Member ID + last 4 digits
    if (!identifier) return res.status(400).json({ error: 'Please enter your Mobile Number or Member ID' });
    const digits = identifier.replace(/\D/g, '');

    if (digits.length >= 10) {
      member = db.prepare(`
        SELECT m.*, p.name AS plan_name
        FROM members m
        LEFT JOIN plans p ON m.plan_id = p.id
        WHERE m.phone = ?
      `).get(digits.slice(-10));
    } else {
      member = db.prepare(`
        SELECT m.*, p.name AS plan_name
        FROM members m
        LEFT JOIN plans p ON m.plan_id = p.id
        WHERE UPPER(m.member_code) = UPPER(?)
      `).get(identifier);

      if (member && member.phone.slice(-4) !== phoneLast4) {
        return res.status(403).json({ error: 'Last 4 digits of your registered mobile number do not match.' });
      }
    }

    if (!member) {
      return res.status(404).json({ error: 'Member not found. Check your Mobile Number / Member ID or register as a new member.' });
    }

    // Check if this member already bound a DIFFERENT phone previously
    if (member.bound_device_id && member.bound_device_id !== deviceId) {
      return res.status(403).json({
        error: `This membership (${member.member_code}) is already linked to another phone. Ask reception to unlink your old phone.`
      });
    }

    // Permanently bind this phone to this member
    db.prepare('UPDATE members SET bound_device_id = ? WHERE id = ?').run(deviceId, member.id);
    member.bound_device_id = deviceId;
  }

  const computed_status = computeMemberState(member);
  if (computed_status === 'expired') {
    return res.status(403).json({ error: `Hi ${member.name}, your membership expired on ${member.end_date}. Please renew at reception.` });
  }
  if (computed_status === 'frozen') {
    return res.status(403).json({ error: `Hi ${member.name}, your membership is currently frozen. Please contact reception.` });
  }

  const today = todayStr();
  const existingOpen = db.prepare("SELECT * FROM attendance WHERE member_id = ? AND date = ? AND check_out_time = ''").get(member.id, today);
  if (existingOpen) {
    const outTime = nowTimeStr();
    db.prepare('UPDATE attendance SET check_out_time = ? WHERE id = ?').run(outTime, existingOpen.id);
    const updated = db.prepare('SELECT * FROM attendance WHERE id = ?').get(existingOpen.id);
    return res.json({
      action: 'check_out',
      message: `Goodbye ${member.name}! Checked out at ${outTime}.`,
      member: { ...member, computed_status },
      attendance: updated
    });
  }

  const inTime = nowTimeStr();
  const info = db.prepare(`
    INSERT INTO attendance (member_id, date, check_in_time, check_out_time, batch, notes, device_id)
    VALUES (?, ?, ?, '', ?, 'Kiosk QR', ?)
  `).run(member.id, today, inTime, member.batch, deviceId);

  const created = db.prepare('SELECT * FROM attendance WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({
    action: 'check_in',
    message: `Welcome ${member.name} (${member.member_code})! Checked in at ${inTime}.`,
    member: { ...member, computed_status },
    attendance: created
  });
});

// Payments & Receipts
app.get('/api/payments', (req, res) => {
  const { q = '', mode = 'all' } = req.query;
  const rows = db.prepare(`
    SELECT pay.*, m.member_code, m.name AS member_name, m.phone AS member_phone, m.end_date, m.balance_due, p.name AS plan_name
    FROM payments pay
    JOIN members m ON pay.member_id = m.id
    LEFT JOIN plans p ON pay.plan_id = p.id
    ORDER BY pay.id DESC
  `).all();

  const search = String(q).trim().toLowerCase();
  const filtered = rows.filter((r) => {
    if (mode !== 'all' && r.payment_mode !== mode) return false;
    if (search) {
      const hay = `${r.receipt_no} ${r.member_code} ${r.member_name} ${r.member_phone}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });
  res.json(filtered);
});

app.post('/api/payments', (req, res) => {
  const { member_id, amount, discount = 0, payment_mode = 'UPI', payment_type = 'Balance', payment_date, notes = '' } = req.body;
  const member = db.prepare('SELECT * FROM members WHERE id = ?').get(member_id);
  if (!member) return res.status(404).json({ error: 'Member not found' });

  const paid = Number(amount);
  if (!paid || paid <= 0) return res.status(400).json({ error: 'Valid amount is required' });

  const receipt_no = nextReceiptNo();
  const info = db.prepare(`
    INSERT INTO payments (receipt_no, member_id, plan_id, amount, discount, payment_mode, payment_type, payment_date, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(receipt_no, member_id, member.plan_id, paid, Number(discount), payment_mode, payment_type, payment_date || todayStr(), notes);

  const newDue = Math.max(0, Number(member.balance_due) - paid - Number(discount));
  db.prepare('UPDATE members SET amount_paid = amount_paid + ?, balance_due = ? WHERE id = ?').run(paid, newDue, member_id);

  const created = db.prepare(`
    SELECT pay.*, m.member_code, m.name AS member_name, m.phone AS member_phone, m.end_date, m.balance_due, p.name AS plan_name
    FROM payments pay
    JOIN members m ON pay.member_id = m.id
    LEFT JOIN plans p ON pay.plan_id = p.id
    WHERE pay.id = ?
  `).get(info.lastInsertRowid);
  res.status(201).json(created);
});

// Plans
app.get('/api/plans', (_req, res) => {
  res.json(db.prepare('SELECT * FROM plans ORDER BY duration_days ASC').all());
});

app.post('/api/plans', (req, res) => {
  const { name, duration_days, price, description = '' } = req.body;
  if (!name || !duration_days || !price) return res.status(400).json({ error: 'Name, duration, and price required' });
  const info = db.prepare('INSERT INTO plans (name, duration_days, price, description) VALUES (?, ?, ?, ?)').run(name, Number(duration_days), Number(price), description);
  res.status(201).json(db.prepare('SELECT * FROM plans WHERE id = ?').get(info.lastInsertRowid));
});

app.put('/api/plans/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM plans WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Plan not found' });
  const b = req.body;
  db.prepare('UPDATE plans SET name = ?, duration_days = ?, price = ?, description = ?, is_active = ? WHERE id = ?')
    .run(b.name ?? existing.name, Number(b.duration_days ?? existing.duration_days), Number(b.price ?? existing.price), b.description ?? existing.description, b.is_active !== undefined ? Number(b.is_active) : existing.is_active, req.params.id);
  res.json(db.prepare('SELECT * FROM plans WHERE id = ?').get(req.params.id));
});

// Enquiries
app.get('/api/enquiries', (_req, res) => {
  res.json(db.prepare('SELECT * FROM enquiries ORDER BY id DESC').all());
});

app.post('/api/enquiries', (req, res) => {
  const { name, phone, interested_plan = 'Monthly Basic', preferred_shift = 'Morning', source = 'Walk-in', follow_up_date, notes = '' } = req.body;
  if (!name || !phone) return res.status(400).json({ error: 'Name and phone required' });
  const info = db.prepare(`
    INSERT INTO enquiries (name, phone, interested_plan, preferred_shift, source, follow_up_date, status, notes)
    VALUES (?, ?, ?, ?, ?, ?, 'New', ?)
  `).run(name, phone, interested_plan, preferred_shift, source, follow_up_date || todayStr(), notes);
  res.status(201).json(db.prepare('SELECT * FROM enquiries WHERE id = ?').get(info.lastInsertRowid));
});

app.put('/api/enquiries/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM enquiries WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Enquiry not found' });
  const b = req.body;
  db.prepare('UPDATE enquiries SET status = ?, follow_up_date = ?, notes = ? WHERE id = ?')
    .run(b.status ?? existing.status, b.follow_up_date ?? existing.follow_up_date, b.notes ?? existing.notes, req.params.id);
  res.json(db.prepare('SELECT * FROM enquiries WHERE id = ?').get(req.params.id));
});

app.delete('/api/enquiries/:id', (req, res) => {
  db.prepare('DELETE FROM enquiries WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// Trainers
app.get('/api/trainers', (_req, res) => {
  res.json(db.prepare('SELECT * FROM trainers ORDER BY id DESC').all());
});

app.post('/api/trainers', (req, res) => {
  const { name, phone, specialization = 'General Fitness', shift = 'Morning & Evening', salary = 0 } = req.body;
  if (!name || !phone) return res.status(400).json({ error: 'Name and phone required' });
  const info = db.prepare('INSERT INTO trainers (name, phone, specialization, shift, salary) VALUES (?, ?, ?, ?, ?)').run(name, phone, specialization, shift, Number(salary));
  res.status(201).json(db.prepare('SELECT * FROM trainers WHERE id = ?').get(info.lastInsertRowid));
});

app.put('/api/trainers/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM trainers WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Trainer not found' });
  const b = req.body;
  db.prepare('UPDATE trainers SET name = ?, phone = ?, specialization = ?, shift = ?, salary = ?, is_active = ? WHERE id = ?')
    .run(b.name ?? existing.name, b.phone ?? existing.phone, b.specialization ?? existing.specialization, b.shift ?? existing.shift, Number(b.salary ?? existing.salary), b.is_active !== undefined ? Number(b.is_active) : existing.is_active, req.params.id);
  res.json(db.prepare('SELECT * FROM trainers WHERE id = ?').get(req.params.id));
});

// Expenses
app.get('/api/expenses', (_req, res) => {
  res.json(db.prepare('SELECT * FROM expenses ORDER BY expense_date DESC, id DESC').all());
});

app.post('/api/expenses', (req, res) => {
  const { title, category = 'Other', amount, expense_date, payment_mode = 'Cash', notes = '' } = req.body;
  if (!title || !amount) return res.status(400).json({ error: 'Title and amount required' });
  const info = db.prepare('INSERT INTO expenses (title, category, amount, expense_date, payment_mode, notes) VALUES (?, ?, ?, ?, ?, ?)')
    .run(title, category, Number(amount), expense_date || todayStr(), payment_mode, notes);
  res.status(201).json(db.prepare('SELECT * FROM expenses WHERE id = ?').get(info.lastInsertRowid));
});

app.delete('/api/expenses/:id', (req, res) => {
  db.prepare('DELETE FROM expenses WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// Settings
app.get('/api/settings', (_req, res) => {
  const rows = db.prepare("SELECT * FROM settings WHERE key != 'admin_password_hash'").all();
  const obj = {};
  for (const r of rows) obj[r.key] = r.value;
  res.json(obj);
});

app.put('/api/settings', requireAuth, (req, res) => {
  const upsert = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  for (const [k, v] of Object.entries(req.body)) {
    if (k === 'admin_password_hash' || k === 'admin_username') continue;
    upsert.run(k, String(v));
  }
  const rows = db.prepare("SELECT * FROM settings WHERE key != 'admin_password_hash'").all();
  const obj = {};
  for (const r of rows) obj[r.key] = r.value;
  res.json(obj);
});

// Backup download
app.get('/api/backup', (_req, res) => {
  const payload = {
    exported_at: new Date().toISOString(),
    gym: 'Maa Narmada Fitness',
    settings: db.prepare('SELECT * FROM settings').all(),
    plans: db.prepare('SELECT * FROM plans').all(),
    trainers: db.prepare('SELECT * FROM trainers').all(),
    members: db.prepare('SELECT * FROM members').all(),
    payments: db.prepare('SELECT * FROM payments').all(),
    attendance: db.prepare('SELECT * FROM attendance').all(),
    measurements: db.prepare('SELECT * FROM measurements').all(),
    enquiries: db.prepare('SELECT * FROM enquiries').all(),
    expenses: db.prepare('SELECT * FROM expenses').all()
  };
  res.setHeader('Content-Disposition', `attachment; filename="maa-narmada-fitness-backup-${todayStr()}.json"`);
  res.json(payload);
});

// Serve built frontend in production
const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Maa Narmada Fitness API running on port ${PORT}`);
  console.log(`SQLite DB: ${dbPath}`);
});
