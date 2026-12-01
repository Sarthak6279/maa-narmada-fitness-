import React, { useEffect, useState } from 'react';
import { CheckCircle2, AlertTriangle, UserPlus, LogIn, LogOut, ArrowLeft, Dumbbell, ShieldCheck, Smartphone } from 'lucide-react';
import { api, formatINR } from '../api.js';

function getOrCreateDeviceId() {
  let id = localStorage.getItem('mnf_device_id');
  if (!id) {
    id = 'dev-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
    localStorage.setItem('mnf_device_id', id);
  }
  return id;
}

export default function KioskPortal({ onExitKiosk }) {
  const [mode, setMode] = useState('home'); // home | attendance | register
  const [settings, setSettings] = useState({});
  const [plans, setPlans] = useState([]);
  const [boundInfo, setBoundInfo] = useState(null); // { bound, member, openAttendance, completedToday }
  const [identifier, setIdentifier] = useState('');
  const [phoneLast4, setPhoneLast4] = useState('');
  const [statusMsg, setStatusMsg] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [regForm, setRegForm] = useState({
    name: '',
    phone: '',
    age: '',
    gender: 'Male',
    batch: 'Morning',
    goal: 'General Fitness',
    plan_id: ''
  });

  const deviceId = getOrCreateDeviceId();

  const checkBoundDevice = async () => {
    try {
      const res = await api(`/api/attendance/kiosk-device?device_id=${encodeURIComponent(deviceId)}`);
      setBoundInfo(res);
    } catch {
      setBoundInfo({ bound: false });
    }
  };

  useEffect(() => {
    Promise.all([api('/api/settings'), api('/api/plans')]).then(([s, p]) => {
      setSettings(s);
      const activePlans = p.filter((x) => x.is_active);
      setPlans(activePlans);
      if (activePlans.length) {
        setRegForm((prev) => ({ ...prev, plan_id: activePlans[0].id }));
      }
    }).catch(() => {});
    checkBoundDevice();
  }, []);

  const isMemberCode = identifier.trim().toUpperCase().startsWith('MNF');

  const handleInstantRecognizedAttendance = async () => {
    setSubmitting(true);
    setStatusMsg(null);
    try {
      const res = await api('/api/attendance/kiosk-check-in', {
        method: 'POST',
        body: JSON.stringify({ device_id: deviceId })
      });
      setStatusMsg({
        ok: true,
        text: res.message,
        sub: `Plan: ${res.member.plan_name || 'Member'} • Valid till ${res.member.end_date}`
      });
      await checkBoundDevice();
    } catch (err) {
      setStatusMsg({ ok: false, text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkAttendance = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setStatusMsg(null);
    try {
      const res = await api('/api/attendance/kiosk-check-in', {
        method: 'POST',
        body: JSON.stringify({
          identifier: identifier.trim(),
          phone_last4: phoneLast4.trim(),
          device_id: deviceId
        })
      });
      setStatusMsg({
        ok: true,
        text: `${res.message} Your phone is now permanently linked for 1-tap attendance!`,
        sub: `Plan: ${res.member.plan_name || 'Member'} • Valid till ${res.member.end_date}`
      });
      setIdentifier('');
      setPhoneLast4('');
      await checkBoundDevice();
      setMode('home');
    } catch (err) {
      setStatusMsg({ ok: false, text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const created = await api('/api/members', {
        method: 'POST',
        body: JSON.stringify({
          ...regForm,
          admission_fee: Number(settings.admission_fee || 0),
          amount_paid: 0
        })
      });
      setStatusMsg({
        ok: true,
        text: `Welcome ${created.name}! Your Member ID is ${created.member_code}.`,
        sub: 'Please complete your fee payment at the reception desk.'
      });
      setMode('home');
      setRegForm((prev) => ({ ...prev, name: '', phone: '', age: '' }));
    } catch (err) {
      setStatusMsg({ ok: false, text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const boundMember = boundInfo?.bound ? boundInfo.member : null;

  return (
    <div style={{ minHeight: '100vh', background: 'linear-gradient(180deg, #0f172a 0%, #1e293b 42%, #f1f5f9 42%, #f1f5f9 100%)', padding: '20px 16px 40px' }}>
      <div style={{ maxWidth: 520, margin: '0 auto' }}>
        <div style={{ textAlign: 'center', color: '#fff', padding: '14px 0 22px' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 52, height: 52, borderRadius: 14, background: 'linear-gradient(135deg, #f97316, #dc2626)', marginBottom: 10 }}>
            <Dumbbell size={26} color="#fff" />
          </div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>{settings.gym_name || 'Maa Narmada Fitness'}</h1>
          <p style={{ margin: '4px 0 0', fontSize: 12.5, color: '#cbd5e1' }}>
            {settings.tagline || 'Strength • Discipline • Transformation'}
          </p>
        </div>

        {statusMsg && (
          <div
            className="card"
            style={{
              marginBottom: 16,
              background: statusMsg.ok ? '#dcfce7' : '#fee2e2',
              borderColor: statusMsg.ok ? '#86efac' : '#fca5a5',
              color: statusMsg.ok ? '#14532d' : '#991b1b'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
              {statusMsg.ok ? <CheckCircle2 size={20} style={{ flexShrink: 0, marginTop: 2 }} /> : <AlertTriangle size={20} style={{ flexShrink: 0, marginTop: 2 }} />}
              <div>
                <div style={{ fontWeight: 700 }}>{statusMsg.text}</div>
                {statusMsg.sub && <div style={{ fontSize: 12.5, marginTop: 3 }}>{statusMsg.sub}</div>}
              </div>
            </div>
          </div>
        )}

        {/* Recognized Phone: 1-Tap Attendance Only (Locked to this Member) */}
        {boundMember && (
          <div className="card" style={{ border: '2px solid #16a34a', display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', borderRadius: 8, background: '#dcfce7', color: '#14532d', fontSize: 12.5, fontWeight: 600 }}>
              <Smartphone size={16} />
              <span>Phone Recognized &amp; Locked to Your Membership</span>
            </div>

            <div>
              <div style={{ fontSize: 20, fontWeight: 800 }}>{boundMember.name}</div>
              <div style={{ fontSize: 13.5, color: 'var(--text-muted)', marginTop: 3 }}>
                {boundMember.member_code} • {boundMember.batch} Batch • {boundMember.plan_name}
              </div>
              <div style={{ fontSize: 13, marginTop: 4 }}>
                Valid till: <strong>{boundMember.end_date}</strong>{' '}
                <span className={`badge badge-${boundMember.computed_status}`}>{boundMember.computed_status}</span>
              </div>
            </div>

            {boundInfo.openAttendance ? (
              <button
                className="btn btn-secondary"
                disabled={submitting}
                onClick={handleInstantRecognizedAttendance}
                style={{ padding: '14px 18px', fontSize: 16, borderColor: '#ea580c', color: '#ea580c' }}
              >
                <LogOut size={18} /> {submitting ? 'Updating...' : `Checked In at ${boundInfo.openAttendance.check_in_time} — Tap to Check Out`}
              </button>
            ) : (
              <button
                className="btn btn-primary"
                disabled={submitting}
                onClick={handleInstantRecognizedAttendance}
                style={{ padding: '14px 18px', fontSize: 16 }}
              >
                <LogIn size={18} /> {submitting ? 'Marking...' : 'Tap to Mark Attendance'}
              </button>
            )}

            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', textAlign: 'center' }}>
              No need to enter your name or number again. Other members cannot be marked from this phone.
            </div>

            {onExitKiosk && (
              <button className="btn btn-secondary" onClick={onExitKiosk}>
                Back to Admin Dashboard
              </button>
            )}
          </div>
        )}

        {/* Unbound Phone: First-Time Verification or New Member Registration */}
        {!boundMember && mode === 'home' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <button
              className="card"
              onClick={() => { setStatusMsg(null); setMode('attendance'); }}
              style={{ textAlign: 'left', cursor: 'pointer', border: '2px solid #ea580c', display: 'flex', alignItems: 'center', gap: 14, padding: 20 }}
            >
              <div style={{ width: 48, height: 48, borderRadius: 12, background: '#fff7ed', color: '#ea580c', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                <LogIn size={24} />
              </div>
              <div>
                <div style={{ fontSize: 17, fontWeight: 800, color: '#0f172a' }}>Mark Daily Attendance</div>
                <div style={{ fontSize: 13, color: '#64748b', marginTop: 3 }}>
                  First time? Enter your Mobile Number once to link this phone permanently
                </div>
              </div>
            </button>

            <button
              className="card"
              onClick={() => { setStatusMsg(null); setMode('register'); }}
              style={{ textAlign: 'left', cursor: 'pointer', border: '2px solid #0f172a', display: 'flex', alignItems: 'center', gap: 14, padding: 20 }}
            >
              <div style={{ width: 48, height: 48, borderRadius: 12, background: '#f1f5f9', color: '#0f172a', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                <UserPlus size={24} />
              </div>
              <div>
                <div style={{ fontSize: 17, fontWeight: 800, color: '#0f172a' }}>New Member Registration</div>
                <div style={{ fontSize: 13, color: '#64748b', marginTop: 3 }}>
                  Joining Maa Narmada Fitness? Register yourself here in 30 seconds
                </div>
              </div>
            </button>

            {onExitKiosk && (
              <button className="btn btn-secondary" onClick={onExitKiosk} style={{ marginTop: 8 }}>
                Back to Admin Dashboard
              </button>
            )}
          </div>
        )}

        {!boundMember && mode === 'attendance' && (
          <div className="card">
            <div className="card-header">
              <button className="btn btn-secondary btn-sm" onClick={() => setMode('home')}>
                <ArrowLeft size={15} /> Back
              </button>
              <h3 className="card-title">First-Time Phone Link</h3>
            </div>

            <div style={{ padding: '10px 12px', borderRadius: 8, background: '#f8fafc', border: '1px solid var(--border)', fontSize: 12.5, color: '#475569', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
              <ShieldCheck size={16} color="#16a34a" style={{ flexShrink: 0 }} />
              <span>Enter your details once. Next time you scan, this phone will automatically recognize you!</span>
            </div>

            <form onSubmit={handleMarkAttendance} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="form-field">
                <label>Registered 10-Digit Mobile Number or Member ID *</label>
                <input
                  className="input"
                  required
                  placeholder="e.g. 9893011001 or MNF-001"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  autoFocus
                />
              </div>

              {isMemberCode && (
                <div className="form-field">
                  <label>Verify Last 4 Digits of Your Mobile Number *</label>
                  <input
                    className="input"
                    required
                    maxLength={4}
                    placeholder="e.g. 1001"
                    value={phoneLast4}
                    onChange={(e) => setPhoneLast4(e.target.value)}
                  />
                </div>
              )}

              <button type="submit" className="btn btn-primary" disabled={submitting} style={{ padding: '11px 16px' }}>
                <LogIn size={16} /> {submitting ? 'Linking & Marking...' : 'Link Phone & Mark Attendance'}
              </button>
            </form>
          </div>
        )}

        {!boundMember && mode === 'register' && (
          <div className="card">
            <div className="card-header">
              <button className="btn btn-secondary btn-sm" onClick={() => setMode('home')}>
                <ArrowLeft size={15} /> Back
              </button>
              <h3 className="card-title">New Member Registration</h3>
            </div>

            <form onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="form-field">
                <label>Full Name *</label>
                <input className="input" required value={regForm.name} onChange={(e) => setRegForm({ ...regForm, name: e.target.value })} placeholder="Enter your full name" />
              </div>
              <div className="form-field">
                <label>Mobile / WhatsApp Number *</label>
                <input className="input" required value={regForm.phone} onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })} placeholder="10-digit mobile number" />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div className="form-field">
                  <label>Age</label>
                  <input className="input" type="number" value={regForm.age} onChange={(e) => setRegForm({ ...regForm, age: e.target.value })} />
                </div>
                <div className="form-field">
                  <label>Gender</label>
                  <select className="select" value={regForm.gender} onChange={(e) => setRegForm({ ...regForm, gender: e.target.value })}>
                    <option>Male</option>
                    <option>Female</option>
                    <option>Other</option>
                  </select>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div className="form-field">
                  <label>Preferred Batch</label>
                  <select className="select" value={regForm.batch} onChange={(e) => setRegForm({ ...regForm, batch: e.target.value })}>
                    <option>Morning</option>
                    <option>Evening</option>
                    <option>Flexible</option>
                  </select>
                </div>
                <div className="form-field">
                  <label>Fitness Goal</label>
                  <select className="select" value={regForm.goal} onChange={(e) => setRegForm({ ...regForm, goal: e.target.value })}>
                    <option>General Fitness</option>
                    <option>Weight Loss</option>
                    <option>Muscle Gain</option>
                    <option>Strength</option>
                  </select>
                </div>
              </div>
              <div className="form-field">
                <label>Select Membership Plan *</label>
                <select className="select" value={regForm.plan_id} onChange={(e) => setRegForm({ ...regForm, plan_id: e.target.value })}>
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} — {formatINR(p.price)} ({p.duration_days} days)</option>
                  ))}
                </select>
              </div>
              <button type="submit" className="btn btn-primary" disabled={submitting} style={{ marginTop: 6, padding: '11px 16px' }}>
                {submitting ? 'Registering...' : 'Complete Registration'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
