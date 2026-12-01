import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.RAILWAY_VOLUME_MOUNT_PATH || process.env.DATA_DIR || path.join(__dirname, '..', 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

export const dbPath = path.join(dataDir, 'maa-narmada-fitness.db');
export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS plans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    duration_days INTEGER NOT NULL,
    price REAL NOT NULL,
    description TEXT DEFAULT '',
    is_active INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS trainers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    specialization TEXT DEFAULT 'General Fitness',
    shift TEXT DEFAULT 'Morning & Evening',
    salary REAL DEFAULT 0,
    joining_date TEXT DEFAULT (date('now', 'localtime')),
    is_active INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    member_code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    age INTEGER,
    gender TEXT DEFAULT 'Male',
    blood_group TEXT DEFAULT '',
    emergency_contact TEXT DEFAULT '',
    address TEXT DEFAULT '',
    batch TEXT DEFAULT 'Morning',
    goal TEXT DEFAULT 'General Fitness',
    health_notes TEXT DEFAULT '',
    plan_id INTEGER REFERENCES plans(id) ON DELETE SET NULL,
    trainer_id INTEGER REFERENCES trainers(id) ON DELETE SET NULL,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    status TEXT DEFAULT 'active',
    total_fee REAL DEFAULT 0,
    amount_paid REAL DEFAULT 0,
    balance_due REAL DEFAULT 0,
    locker_no TEXT DEFAULT '',
    bound_device_id TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    receipt_no TEXT UNIQUE NOT NULL,
    member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    plan_id INTEGER REFERENCES plans(id) ON DELETE SET NULL,
    amount REAL NOT NULL,
    discount REAL DEFAULT 0,
    payment_mode TEXT DEFAULT 'UPI',
    payment_type TEXT DEFAULT 'Admission',
    payment_date TEXT DEFAULT (date('now', 'localtime')),
    notes TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS attendance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    check_in_time TEXT NOT NULL,
    check_out_time TEXT DEFAULT '',
    batch TEXT DEFAULT 'Morning',
    notes TEXT DEFAULT '',
    device_id TEXT DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS measurements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    recorded_date TEXT DEFAULT (date('now', 'localtime')),
    weight_kg REAL,
    height_cm REAL,
    bmi REAL,
    chest_in REAL,
    waist_in REAL,
    arms_in REAL,
    notes TEXT DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS enquiries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    interested_plan TEXT DEFAULT 'Monthly',
    preferred_shift TEXT DEFAULT 'Morning',
    source TEXT DEFAULT 'Walk-in',
    follow_up_date TEXT,
    status TEXT DEFAULT 'New',
    notes TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    category TEXT DEFAULT 'Other',
    amount REAL NOT NULL,
    expense_date TEXT DEFAULT (date('now', 'localtime')),
    payment_mode TEXT DEFAULT 'Cash',
    notes TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  );
`);

function formatDateOffset(daysOffset) {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function hashPassword(password) {
  return crypto.createHash('sha256').update(`mnf-salt:${password}`).digest('hex');
}

export function ensureAdminCredentials() {
  try {
    db.exec("ALTER TABLE attendance ADD COLUMN device_id TEXT DEFAULT ''");
  } catch {
    // Column already exists
  }
  try {
    db.exec("ALTER TABLE members ADD COLUMN bound_device_id TEXT DEFAULT ''");
  } catch {
    // Column already exists
  }
  const upsertMissing = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  upsertMissing.run('admin_username', 'admin');
  upsertMissing.run('admin_password_hash', hashPassword('admin123'));
}

export function seedIfEmpty() {
  ensureAdminCredentials();
  const planCount = db.prepare('SELECT COUNT(*) AS count FROM plans').get().count;
  if (planCount > 0) return;

  const defaultSettings = {
    gym_name: 'Maa Narmada Fitness',
    tagline: 'Strength • Discipline • Transformation',
    phone: '+91 98260 11223',
    address: 'Narmada Road, Near Main Chowk, Jabalpur (M.P.)',
    upi_id: 'maanarmadafitness@upi',
    opening_hours: '5:30 AM – 10:00 PM',
    admission_fee: '300'
  };
  const insertSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  for (const [k, v] of Object.entries(defaultSettings)) {
    insertSetting.run(k, v);
  }

  const insertPlan = db.prepare('INSERT INTO plans (name, duration_days, price, description) VALUES (?, ?, ?, ?)');
  insertPlan.run('Monthly Basic', 30, 1000, 'Full gym floor & cardio access for 1 month');
  insertPlan.run('Quarterly Pro', 90, 2600, '3 months full access + 1 free body assessment');
  insertPlan.run('Half-Yearly Value', 180, 4800, '6 months full access + diet guidance');
  insertPlan.run('Annual Champion', 365, 8500, '12 months unlimited access + locker priority');
  insertPlan.run('Personal Training (1M)', 30, 5000, '1-on-1 dedicated coach + custom workout & diet');

  const insertTrainer = db.prepare('INSERT INTO trainers (name, phone, specialization, shift, salary, joining_date) VALUES (?, ?, ?, ?, ?, ?)');
  insertTrainer.run('Vikram Singh', '9826100101', 'Strength & Bodybuilding', 'Morning', 18000, formatDateOffset(-240));
  insertTrainer.run('Priya Sharma', '9826100102', 'Weight Loss & Functional', 'Evening', 16000, formatDateOffset(-180));
  insertTrainer.run('Arjun Patel', '9826100103', 'Powerlifting & Mobility', 'Morning & Evening', 20000, formatDateOffset(-300));

  const insertMember = db.prepare(`
    INSERT INTO members (
      member_code, name, phone, age, gender, blood_group, emergency_contact, address,
      batch, goal, health_notes, plan_id, trainer_id, start_date, end_date, status,
      total_fee, amount_paid, balance_due, locker_no
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const sampleMembers = [
    ['MNF-001', 'Rohit Verma', '9893011001', 26, 'Male', 'O+', '9893099001', 'Vijay Nagar', 'Morning', 'Muscle Gain', 'None', 2, 1, formatDateOffset(-45), formatDateOffset(45), 'active', 2600, 2600, 0, 'L-04'],
    ['MNF-002', 'Ananya Tiwari', '9893011002', 24, 'Female', 'A+', '9893099002', 'Civil Lines', 'Evening', 'Weight Loss', 'Mild knee pain', 1, 2, formatDateOffset(-26), formatDateOffset(4), 'active', 1000, 1000, 0, ''],
    ['MNF-003', 'Siddharth Dubey', '9893011003', 31, 'Male', 'B+', '9893099003', 'Wright Town', 'Morning', 'Strength', 'None', 4, 3, formatDateOffset(-120), formatDateOffset(245), 'active', 8500, 7000, 1500, 'L-12'],
    ['MNF-004', 'Kavita Rajput', '9893011004', 29, 'Female', 'AB+', '9893099004', 'Napier Town', 'Evening', 'General Fitness', 'None', 3, 2, formatDateOffset(-60), formatDateOffset(120), 'active', 4800, 4800, 0, ''],
    ['MNF-005', 'Manish Sahu', '9893011005', 22, 'Male', 'O-', '9893099005', 'Gwarighat Road', 'Morning', 'Muscle Gain', 'None', 1, 1, formatDateOffset(-28), formatDateOffset(2), 'active', 1300, 1000, 300, ''],
    ['MNF-006', 'Deepak Kushwaha', '9893011006', 35, 'Male', 'B-', '9893099006', 'Adhartal', 'Evening', 'Weight Loss', 'BP monitoring', 1, 3, formatDateOffset(-38), formatDateOffset(-8), 'expired', 1000, 1000, 0, ''],
    ['MNF-007', 'Pooja Mishra', '9893011007', 27, 'Female', 'A-', '9893099007', 'Madan Mahal', 'Morning', 'Weight Loss', 'None', 5, 2, formatDateOffset(-15), formatDateOffset(15), 'active', 5000, 5000, 0, 'L-08'],
    ['MNF-008', 'Harshvardhan Jain', '9893011008', 21, 'Male', 'O+', '9893099008', 'Sadar Bazar', 'Evening', 'Strength', 'None', 2, 3, formatDateOffset(-10), formatDateOffset(80), 'active', 2600, 2600, 0, '']
  ];
  for (const m of sampleMembers) {
    insertMember.run(...m);
  }

  const insertPayment = db.prepare(`
    INSERT INTO payments (receipt_no, member_id, plan_id, amount, discount, payment_mode, payment_type, payment_date, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertPayment.run('MNF-REC-0001', 1, 2, 2600, 0, 'UPI', 'Renewal', formatDateOffset(-45), 'Paid via PhonePe');
  insertPayment.run('MNF-REC-0002', 2, 1, 1000, 0, 'Cash', 'Renewal', formatDateOffset(-26), 'Cash at desk');
  insertPayment.run('MNF-REC-0003', 3, 4, 7000, 0, 'UPI', 'Admission', formatDateOffset(-120), '₹1500 pending');
  insertPayment.run('MNF-REC-0004', 4, 3, 4800, 0, 'Card', 'Admission', formatDateOffset(-60), 'Card swipe');
  insertPayment.run('MNF-REC-0005', 5, 1, 1000, 0, 'Cash', 'Admission', formatDateOffset(-28), 'Admission fee ₹300 due');
  insertPayment.run('MNF-REC-0006', 7, 5, 5000, 0, 'UPI', 'PT', formatDateOffset(-15), 'Personal training');
  insertPayment.run('MNF-REC-0007', 8, 2, 2600, 0, 'UPI', 'Admission', formatDateOffset(0), 'Today admission');

  const today = formatDateOffset(0);
  const insertAttendance = db.prepare(`
    INSERT INTO attendance (member_id, date, check_in_time, check_out_time, batch, notes)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertAttendance.run(1, today, '06:15', '07:35', 'Morning', '');
  insertAttendance.run(3, today, '06:40', '08:05', 'Morning', '');
  insertAttendance.run(5, today, '07:10', '', 'Morning', '');
  insertAttendance.run(7, today, '07:30', '08:45', 'Morning', 'PT Session');
  insertAttendance.run(1, formatDateOffset(-1), '06:20', '07:40', 'Morning', '');
  insertAttendance.run(2, formatDateOffset(-1), '17:45', '18:55', 'Evening', '');
  insertAttendance.run(4, formatDateOffset(-1), '18:10', '19:20', 'Evening', '');

  const insertMeasurement = db.prepare(`
    INSERT INTO measurements (member_id, recorded_date, weight_kg, height_cm, bmi, chest_in, waist_in, arms_in, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertMeasurement.run(1, formatDateOffset(-45), 72.5, 175, 23.7, 39, 32, 14.2, 'Baseline');
  insertMeasurement.run(1, formatDateOffset(-5), 74.0, 175, 24.2, 40, 31.5, 14.8, 'Good lean gain');
  insertMeasurement.run(2, formatDateOffset(-26), 65.0, 162, 24.8, 35, 30, 11.5, 'Starting weight loss');

  const insertEnquiry = db.prepare(`
    INSERT INTO enquiries (name, phone, interested_plan, preferred_shift, source, follow_up_date, status, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertEnquiry.run('Nikhil Agrawal', '9826551101', 'Quarterly Pro', 'Morning', 'Walk-in', formatDateOffset(0), 'Follow-up', 'Wants morning batch with Vikram sir');
  insertEnquiry.run('Ritu Chouhan', '9826551102', 'Monthly Basic', 'Evening', 'Instagram', formatDateOffset(1), 'New', 'Asked for female trainer availability');
  insertEnquiry.run('Saurabh Yadav', '9826551103', 'Annual Champion', 'Morning', 'Friend Referral', formatDateOffset(2), 'New', 'Visiting for trial tomorrow');

  const insertExpense = db.prepare(`
    INSERT INTO expenses (title, category, amount, expense_date, payment_mode, notes)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertExpense.run('Gym Hall Monthly Rent', 'Rent', 22000, formatDateOffset(-5), 'UPI', 'November rent');
  insertExpense.run('Electricity Bill', 'Electricity', 4850, formatDateOffset(-3), 'UPI', 'AC & Treadmills');
  insertExpense.run('Treadmill Belt Servicing', 'Maintenance', 1500, formatDateOffset(-1), 'Cash', 'Technician visit');
}
