import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { api, formatINR } from '../api.js';

export default function MemberModal({ plans, trainers, initialData, onClose, onSaved, notify }) {
  const isEdit = Boolean(initialData?.id);
  const defaultPlan = plans.find((p) => p.is_active) || plans[0];

  const [form, setForm] = useState({
    name: initialData?.name || '',
    phone: initialData?.phone || '',
    age: initialData?.age || '',
    gender: initialData?.gender || 'Male',
    blood_group: initialData?.blood_group || '',
    emergency_contact: initialData?.emergency_contact || '',
    address: initialData?.address || '',
    batch: initialData?.batch || initialData?.preferred_shift || 'Morning',
    goal: initialData?.goal || 'General Fitness',
    health_notes: initialData?.health_notes || '',
    plan_id: initialData?.plan_id || defaultPlan?.id || '',
    trainer_id: initialData?.trainer_id || '',
    start_date: initialData?.start_date || new Date().toISOString().slice(0, 10),
    admission_fee: isEdit ? 0 : 300,
    discount: 0,
    amount_paid: defaultPlan ? Number(defaultPlan.price) + 300 : 0,
    payment_mode: 'UPI',
    locker_no: initialData?.locker_no || ''
  });
  const [saving, setSaving] = useState(false);

  const selectedPlan = plans.find((p) => String(p.id) === String(form.plan_id));
  const netFee = selectedPlan
    ? Math.max(0, Number(selectedPlan.price) + Number(form.admission_fee || 0) - Number(form.discount || 0))
    : 0;

  useEffect(() => {
    if (!isEdit && selectedPlan) {
      setForm((prev) => ({
        ...prev,
        amount_paid: Math.max(0, Number(selectedPlan.price) + Number(prev.admission_fee || 0) - Number(prev.discount || 0))
      }));
    }
  }, [form.plan_id, form.admission_fee, form.discount, isEdit]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (isEdit) {
        await api(`/api/members/${initialData.id}`, {
          method: 'PUT',
          body: JSON.stringify(form)
        });
        notify('Member updated successfully');
      } else {
        await api('/api/members', {
          method: 'POST',
          body: JSON.stringify(form)
        });
        notify('New member registered!');
      }
      onSaved();
    } catch (err) {
      notify(err.message, true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal-lg" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{isEdit ? `Edit Member — ${initialData.member_code}` : 'New Gym Admission (Digital Register)'}</h3>
          <button className="btn btn-secondary btn-sm" onClick={onClose}><X size={16} /></button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-grid">
              <div className="form-field">
                <label>Full Name *</label>
                <input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Rohit Verma" />
              </div>
              <div className="form-field">
                <label>Phone / WhatsApp *</label>
                <input className="input" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="10-digit mobile number" />
              </div>
              <div className="form-field">
                <label>Age</label>
                <input className="input" type="number" value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} />
              </div>
              <div className="form-field">
                <label>Gender</label>
                <select className="select" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                  <option>Male</option>
                  <option>Female</option>
                  <option>Other</option>
                </select>
              </div>
              <div className="form-field">
                <label>Batch / Shift</label>
                <select className="select" value={form.batch} onChange={(e) => setForm({ ...form, batch: e.target.value })}>
                  <option>Morning</option>
                  <option>Evening</option>
                  <option>Flexible</option>
                </select>
              </div>
              <div className="form-field">
                <label>Fitness Goal</label>
                <select className="select" value={form.goal} onChange={(e) => setForm({ ...form, goal: e.target.value })}>
                  <option>General Fitness</option>
                  <option>Weight Loss</option>
                  <option>Muscle Gain</option>
                  <option>Strength</option>
                  <option>Athletic / Endurance</option>
                </select>
              </div>
              <div className="form-field">
                <label>Assigned Trainer</label>
                <select className="select" value={form.trainer_id} onChange={(e) => setForm({ ...form, trainer_id: e.target.value })}>
                  <option value="">— None —</option>
                  {trainers.filter((t) => t.is_active).map((t) => (
                    <option key={t.id} value={t.id}>{t.name} ({t.shift})</option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label>Blood Group & Locker No.</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input className="input" placeholder="e.g. O+" value={form.blood_group} onChange={(e) => setForm({ ...form, blood_group: e.target.value })} />
                  <input className="input" placeholder="Locker (L-01)" value={form.locker_no} onChange={(e) => setForm({ ...form, locker_no: e.target.value })} />
                </div>
              </div>
              <div className="form-field">
                <label>Emergency Contact</label>
                <input className="input" value={form.emergency_contact} onChange={(e) => setForm({ ...form, emergency_contact: e.target.value })} />
              </div>
              <div className="form-field">
                <label>Address</label>
                <input className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </div>
              <div className="form-field full">
                <label>Health / Medical / Injury Notes</label>
                <input className="input" value={form.health_notes} onChange={(e) => setForm({ ...form, health_notes: e.target.value })} placeholder="Any knee pain, BP, asthma, etc." />
              </div>

              {!isEdit && (
                <>
                  <div className="form-field full" style={{ borderTop: '1px solid var(--border)', paddingTop: 12, marginTop: 4 }}>
                    <strong style={{ fontSize: 13.5 }}>Membership Plan & Fee Details</strong>
                  </div>
                  <div className="form-field">
                    <label>Membership Plan *</label>
                    <select className="select" value={form.plan_id} onChange={(e) => setForm({ ...form, plan_id: e.target.value })}>
                      {plans.filter((p) => p.is_active).map((p) => (
                        <option key={p.id} value={p.id}>{p.name} — {formatINR(p.price)} ({p.duration_days}d)</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-field">
                    <label>Start Date</label>
                    <input className="input" type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
                  </div>
                  <div className="form-field">
                    <label>Admission Fee (₹)</label>
                    <input className="input" type="number" min="0" value={form.admission_fee} onChange={(e) => setForm({ ...form, admission_fee: e.target.value })} />
                  </div>
                  <div className="form-field">
                    <label>Discount (₹)</label>
                    <input className="input" type="number" min="0" value={form.discount} onChange={(e) => setForm({ ...form, discount: e.target.value })} />
                  </div>
                  <div className="form-field">
                    <label>Amount Paid Now (Total Net: {formatINR(netFee)})</label>
                    <input className="input" type="number" min="0" value={form.amount_paid} onChange={(e) => setForm({ ...form, amount_paid: e.target.value })} />
                  </div>
                  <div className="form-field">
                    <label>Payment Mode</label>
                    <select className="select" value={form.payment_mode} onChange={(e) => setForm({ ...form, payment_mode: e.target.value })}>
                      <option>UPI</option>
                      <option>Cash</option>
                      <option>Card</option>
                    </select>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Register Member'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
