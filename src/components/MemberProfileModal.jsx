import React, { useEffect, useState } from 'react';
import { X, RefreshCw, IndianRupee, Activity, Snowflake, Play, MessageCircle } from 'lucide-react';
import { api, formatINR, whatsappUrl } from '../api.js';
import MemberQrCard from './MemberQrCard.jsx';

export default function MemberProfileModal({ memberId, plans, onClose, onUpdated, notify }) {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('overview');
  const [renewForm, setRenewForm] = useState({ plan_id: '', discount: 0, amount_paid: '', payment_mode: 'UPI' });
  const [payForm, setPayForm] = useState({ amount: '', payment_mode: 'UPI', notes: 'Balance clearance' });
  const [measForm, setMeasForm] = useState({ weight_kg: '', height_cm: '', chest_in: '', waist_in: '', arms_in: '', notes: '' });

  const load = async () => {
    try {
      const res = await api(`/api/members/${memberId}`);
      setData(res);
      const p = plans.find((x) => x.id === res.plan_id) || plans[0];
      if (p) {
        setRenewForm({ plan_id: p.id, discount: 0, amount_paid: p.price, payment_mode: 'UPI' });
      }
      setPayForm((prev) => ({ ...prev, amount: res.balance_due > 0 ? res.balance_due : '' }));
    } catch (err) {
      notify(err.message, true);
    }
  };

  useEffect(() => {
    if (memberId) load();
  }, [memberId]);

  if (!data) return null;

  const selectedRenewPlan = plans.find((p) => String(p.id) === String(renewForm.plan_id));

  const handleRenew = async (e) => {
    e.preventDefault();
    try {
      await api(`/api/members/${memberId}/renew`, {
        method: 'POST',
        body: JSON.stringify(renewForm)
      });
      notify('Membership renewed!');
      await load();
      onUpdated();
      setTab('overview');
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handlePayBalance = async (e) => {
    e.preventDefault();
    try {
      await api('/api/payments', {
        method: 'POST',
        body: JSON.stringify({
          member_id: memberId,
          amount: payForm.amount,
          payment_mode: payForm.payment_mode,
          payment_type: 'Balance',
          notes: payForm.notes
        })
      });
      notify('Payment recorded!');
      await load();
      onUpdated();
      setTab('payments');
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleAddMeasurement = async (e) => {
    e.preventDefault();
    try {
      await api(`/api/members/${memberId}/measurements`, {
        method: 'POST',
        body: JSON.stringify(measForm)
      });
      notify('Body measurement saved');
      setMeasForm({ weight_kg: '', height_cm: '', chest_in: '', waist_in: '', arms_in: '', notes: '' });
      await load();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const toggleFreeze = async () => {
    const nextStatus = data.status === 'frozen' ? 'active' : 'frozen';
    try {
      await api(`/api/members/${memberId}`, {
        method: 'PUT',
        body: JSON.stringify({ status: nextStatus })
      });
      notify(nextStatus === 'frozen' ? 'Membership frozen' : 'Membership resumed');
      await load();
      onUpdated();
    } catch (err) {
      notify(err.message, true);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal-lg" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {data.name}
              <span className="badge badge-neutral">{data.member_code}</span>
              <span className={`badge badge-${data.computed_status}`}>{data.computed_status.toUpperCase()}</span>
            </h3>
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 3 }}>
              {data.phone} • {data.batch} Batch • Plan: {data.plan_name} (Valid till {data.end_date})
            </div>
          </div>
          <button className="btn btn-secondary btn-sm" onClick={onClose}><X size={16} /></button>
        </div>

        <div className="modal-body">
          <div className="tabs">
            <button className={`tab-btn ${tab === 'overview' ? 'active' : ''}`} onClick={() => setTab('overview')}>Overview</button>
            <button className={`tab-btn ${tab === 'renew' ? 'active' : ''}`} onClick={() => setTab('renew')}>Renew / Upgrade</button>
            <button className={`tab-btn ${tab === 'payments' ? 'active' : ''}`} onClick={() => setTab('payments')}>Payments ({data.payments.length})</button>
            <button className={`tab-btn ${tab === 'measurements' ? 'active' : ''}`} onClick={() => setTab('measurements')}>Body Stats / BMI</button>
            <button className={`tab-btn ${tab === 'attendance' ? 'active' : ''}`} onClick={() => setTab('attendance')}>Attendance ({data.attendance.length})</button>
            <button className={`tab-btn ${tab === 'qr' ? 'active' : ''}`} onClick={() => setTab('qr')}>QR ID Card</button>
          </div>

          {tab === 'qr' && <MemberQrCard member={data} />}

          {tab === 'overview' && (
            <div>
              <div className="grid-4" style={{ marginBottom: 16 }}>
                <div className="card" style={{ padding: 14 }}>
                  <div className="kpi-label">Plan Validity</div>
                  <div style={{ fontWeight: 700, marginTop: 4 }}>{data.start_date} → {data.end_date}</div>
                </div>
                <div className="card" style={{ padding: 14 }}>
                  <div className="kpi-label">Total Paid</div>
                  <div style={{ fontWeight: 700, marginTop: 4, color: 'var(--success)' }}>{formatINR(data.amount_paid)}</div>
                </div>
                <div className="card" style={{ padding: 14 }}>
                  <div className="kpi-label">Balance Due</div>
                  <div style={{ fontWeight: 700, marginTop: 4, color: data.balance_due > 0 ? 'var(--danger)' : 'var(--text)' }}>
                    {formatINR(data.balance_due)}
                  </div>
                </div>
                <div className="card" style={{ padding: 14 }}>
                  <div className="kpi-label">Trainer & Locker</div>
                  <div style={{ fontWeight: 700, marginTop: 4 }}>{data.trainer_name || 'Unassigned'} {data.locker_no ? `• ${data.locker_no}` : ''}</div>
                </div>
              </div>

              <div className="card" style={{ background: 'var(--surface-alt)', marginBottom: 16 }}>
                <div className="form-grid" style={{ fontSize: 13.5 }}>
                  <div><strong>Age / Gender:</strong> {data.age || '—'} / {data.gender}</div>
                  <div><strong>Blood Group:</strong> {data.blood_group || '—'}</div>
                  <div><strong>Goal:</strong> {data.goal}</div>
                  <div><strong>Emergency Contact:</strong> {data.emergency_contact || '—'}</div>
                  <div className="full"><strong>Address:</strong> {data.address || '—'}</div>
                  <div className="full"><strong>Health Notes:</strong> {data.health_notes || 'None'}</div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button className="btn btn-primary" onClick={() => setTab('renew')}>
                  <RefreshCw size={15} /> Renew Membership
                </button>
                {Number(data.balance_due) > 0 && (
                  <button className="btn btn-success" onClick={() => setTab('payments')}>
                    <IndianRupee size={15} /> Collect Due ({formatINR(data.balance_due)})
                  </button>
                )}
                <button className="btn btn-secondary" onClick={toggleFreeze}>
                  {data.status === 'frozen' ? <><Play size={15} /> Resume Membership</> : <><Snowflake size={15} /> Freeze Membership</>}
                </button>
                <a
                  className="btn btn-whatsapp"
                  href={whatsappUrl(data.phone, `Namaste ${data.name}! Maa Narmada Fitness ki taraf se reminder: aapka gym plan ${data.end_date} tak valid hai. Kripya samay par renew karwayein.`)}
                  target="_blank"
                  rel="noreferrer"
                >
                  <MessageCircle size={15} /> WhatsApp Member
                </a>
                {data.bound_device_id && (
                  <button
                    className="btn btn-secondary"
                    onClick={async () => {
                      await api(`/api/members/${memberId}/reset-device`, { method: 'POST' });
                      notify('Bound phone unlinked. Member can link a new phone on next scan.');
                      load();
                    }}
                  >
                    Unlink Bound Phone
                  </button>
                )}
              </div>
            </div>
          )}

          {tab === 'renew' && (
            <form onSubmit={handleRenew} className="form-grid">
              <div className="form-field">
                <label>Select Plan</label>
                <select
                  className="select"
                  value={renewForm.plan_id}
                  onChange={(e) => {
                    const p = plans.find((x) => String(x.id) === e.target.value);
                    setRenewForm({ ...renewForm, plan_id: e.target.value, amount_paid: p ? Math.max(0, p.price - renewForm.discount) : 0 });
                  }}
                >
                  {plans.filter((p) => p.is_active).map((p) => (
                    <option key={p.id} value={p.id}>{p.name} — {formatINR(p.price)} ({p.duration_days} days)</option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label>Discount (₹)</label>
                <input
                  className="input"
                  type="number"
                  min="0"
                  value={renewForm.discount}
                  onChange={(e) => {
                    const d = Number(e.target.value || 0);
                    setRenewForm({ ...renewForm, discount: d, amount_paid: selectedRenewPlan ? Math.max(0, selectedRenewPlan.price - d) : 0 });
                  }}
                />
              </div>
              <div className="form-field">
                <label>Amount Paid Now (₹)</label>
                <input className="input" type="number" min="0" required value={renewForm.amount_paid} onChange={(e) => setRenewForm({ ...renewForm, amount_paid: e.target.value })} />
              </div>
              <div className="form-field">
                <label>Payment Mode</label>
                <select className="select" value={renewForm.payment_mode} onChange={(e) => setRenewForm({ ...renewForm, payment_mode: e.target.value })}>
                  <option>UPI</option>
                  <option>Cash</option>
                  <option>Card</option>
                </select>
              </div>
              <div className="form-field full">
                <button type="submit" className="btn btn-primary">Confirm Renewal & Generate Receipt</button>
              </div>
            </form>
          )}

          {tab === 'payments' && (
            <div>
              {Number(data.balance_due) > 0 && (
                <form onSubmit={handlePayBalance} className="card" style={{ background: '#fff7ed', marginBottom: 16 }}>
                  <strong style={{ display: 'block', marginBottom: 10 }}>Collect Pending Balance ({formatINR(data.balance_due)})</strong>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <input className="input" style={{ maxWidth: 140 }} type="number" min="1" required value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} placeholder="Amount ₹" />
                    <select className="select" style={{ maxWidth: 120 }} value={payForm.payment_mode} onChange={(e) => setPayForm({ ...payForm, payment_mode: e.target.value })}>
                      <option>UPI</option>
                      <option>Cash</option>
                      <option>Card</option>
                    </select>
                    <input className="input" style={{ flex: 1 }} value={payForm.notes} onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })} placeholder="Notes" />
                    <button type="submit" className="btn btn-success">Record Payment</button>
                  </div>
                </form>
              )}

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Receipt</th>
                      <th>Date</th>
                      <th>Type</th>
                      <th>Mode</th>
                      <th>Amount</th>
                      <th>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.payments.map((p) => (
                      <tr key={p.id}>
                        <td><strong>{p.receipt_no}</strong></td>
                        <td>{p.payment_date}</td>
                        <td>{p.payment_type}</td>
                        <td>{p.payment_mode}</td>
                        <td><strong>{formatINR(p.amount)}</strong></td>
                        <td>{p.notes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'measurements' && (
            <div>
              <form onSubmit={handleAddMeasurement} className="card" style={{ background: 'var(--surface-alt)', marginBottom: 16 }}>
                <strong style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}><Activity size={16} /> Log New Body Measurement</strong>
                <div className="form-grid">
                  <input className="input" type="number" step="0.1" placeholder="Weight (kg)" required value={measForm.weight_kg} onChange={(e) => setMeasForm({ ...measForm, weight_kg: e.target.value })} />
                  <input className="input" type="number" step="0.1" placeholder="Height (cm)" value={measForm.height_cm} onChange={(e) => setMeasForm({ ...measForm, height_cm: e.target.value })} />
                  <input className="input" type="number" step="0.1" placeholder="Chest (in)" value={measForm.chest_in} onChange={(e) => setMeasForm({ ...measForm, chest_in: e.target.value })} />
                  <input className="input" type="number" step="0.1" placeholder="Waist (in)" value={measForm.waist_in} onChange={(e) => setMeasForm({ ...measForm, waist_in: e.target.value })} />
                  <input className="input" type="number" step="0.1" placeholder="Arms (in)" value={measForm.arms_in} onChange={(e) => setMeasForm({ ...measForm, arms_in: e.target.value })} />
                  <input className="input" placeholder="Notes" value={measForm.notes} onChange={(e) => setMeasForm({ ...measForm, notes: e.target.value })} />
                </div>
                <button type="submit" className="btn btn-primary btn-sm" style={{ marginTop: 10 }}>Save Measurement</button>
              </form>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Weight</th>
                      <th>Height</th>
                      <th>BMI</th>
                      <th>Chest</th>
                      <th>Waist</th>
                      <th>Arms</th>
                      <th>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.measurements.length === 0 && <tr><td colSpan="8" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No measurements recorded yet.</td></tr>}
                    {data.measurements.map((m) => (
                      <tr key={m.id}>
                        <td>{m.recorded_date}</td>
                        <td><strong>{m.weight_kg} kg</strong></td>
                        <td>{m.height_cm ? `${m.height_cm} cm` : '—'}</td>
                        <td>{m.bmi || '—'}</td>
                        <td>{m.chest_in ? `${m.chest_in}"` : '—'}</td>
                        <td>{m.waist_in ? `${m.waist_in}"` : '—'}</td>
                        <td>{m.arms_in ? `${m.arms_in}"` : '—'}</td>
                        <td>{m.notes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'attendance' && (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Check-in</th>
                    <th>Check-out</th>
                    <th>Batch</th>
                  </tr>
                </thead>
                <tbody>
                  {data.attendance.length === 0 && <tr><td colSpan="4" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No check-ins recorded yet.</td></tr>}
                  {data.attendance.map((a) => (
                    <tr key={a.id}>
                      <td>{a.date}</td>
                      <td>{a.check_in_time}</td>
                      <td>{a.check_out_time || 'In Gym'}</td>
                      <td>{a.batch}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
