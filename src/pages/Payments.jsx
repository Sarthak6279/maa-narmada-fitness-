import React, { useEffect, useState } from 'react';
import { Search, Plus, Printer, Download } from 'lucide-react';
import { api, downloadCSV, formatINR } from '../api.js';

export default function Payments({ members, onViewReceipt, notify, refreshKey, onPaymentRecorded }) {
  const [payments, setPayments] = useState([]);
  const [q, setQ] = useState('');
  const [mode, setMode] = useState('all');
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ member_id: '', amount: '', payment_mode: 'UPI', payment_type: 'Balance', notes: '' });

  const load = async () => {
    const params = new URLSearchParams({ q, mode });
    const data = await api(`/api/payments?${params.toString()}`);
    setPayments(data);
  };

  useEffect(() => {
    load();
  }, [q, mode, refreshKey]);

  const totalShown = payments.reduce((sum, p) => sum + Number(p.amount || 0), 0);

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      const created = await api('/api/payments', {
        method: 'POST',
        body: JSON.stringify(form)
      });
      notify(`Payment recorded (${created.receipt_no})`);
      setShowAdd(false);
      setForm({ member_id: '', amount: '', payment_mode: 'UPI', payment_type: 'Balance', notes: '' });
      load();
      onPaymentRecorded();
      onViewReceipt(created);
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleExport = () => {
    downloadCSV('maa-narmada-fitness-payments.csv', payments.map((p) => ({
      ReceiptNo: p.receipt_no,
      Date: p.payment_date,
      MemberCode: p.member_code,
      MemberName: p.member_name,
      Plan: p.plan_name,
      Type: p.payment_type,
      Mode: p.payment_mode,
      Amount: p.amount,
      Notes: p.notes
    })));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {showAdd && (
        <form onSubmit={handleAdd} className="card" style={{ background: '#fff7ed', borderColor: '#fdba74' }}>
          <div className="card-header">
            <h3 className="card-title">Record Fee Payment</h3>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowAdd(false)}>Close</button>
          </div>
          <div className="form-grid">
            <div className="form-field">
              <label>Select Member *</label>
              <select
                className="select"
                required
                value={form.member_id}
                onChange={(e) => {
                  const m = members.find((x) => String(x.id) === e.target.value);
                  setForm({ ...form, member_id: e.target.value, amount: m && m.balance_due > 0 ? m.balance_due : form.amount });
                }}
              >
                <option value="">— Choose Member —</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.member_code}) {m.balance_due > 0 ? `— Due: ${formatINR(m.balance_due)}` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label>Amount (₹) *</label>
              <input className="input" type="number" min="1" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            </div>
            <div className="form-field">
              <label>Payment Mode</label>
              <select className="select" value={form.payment_mode} onChange={(e) => setForm({ ...form, payment_mode: e.target.value })}>
                <option>UPI</option>
                <option>Cash</option>
                <option>Card</option>
              </select>
            </div>
            <div className="form-field">
              <label>Payment Type</label>
              <select className="select" value={form.payment_type} onChange={(e) => setForm({ ...form, payment_type: e.target.value })}>
                <option>Balance</option>
                <option>Renewal</option>
                <option>PT</option>
                <option>Supplement / Other</option>
              </select>
            </div>
            <div className="form-field full">
              <label>Notes</label>
              <input className="input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="UPI ref, remarks..." />
            </div>
          </div>
          <button type="submit" className="btn btn-primary" style={{ marginTop: 12 }}>Save & Print Receipt</button>
        </form>
      )}

      <div className="card">
        <div className="toolbar">
          <div className="search-box">
            <Search size={16} />
            <input className="input" placeholder="Search receipt no, member name, phone..." value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <span className="badge badge-active" style={{ padding: '7px 12px' }}>Total: {formatINR(totalShown)}</span>
            <select className="select" style={{ width: 130 }} value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="all">All Modes</option>
              <option value="UPI">UPI</option>
              <option value="Cash">Cash</option>
              <option value="Card">Card</option>
            </select>
            <button className="btn btn-secondary" onClick={handleExport}>
              <Download size={15} /> Export CSV
            </button>
            <button className="btn btn-primary" onClick={() => setShowAdd(!showAdd)}>
              <Plus size={15} /> Record Payment
            </button>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Receipt No</th>
                <th>Date</th>
                <th>Member</th>
                <th>Plan / Type</th>
                <th>Mode</th>
                <th>Amount</th>
                <th>Receipt</th>
              </tr>
            </thead>
            <tbody>
              {payments.length === 0 && (
                <tr><td colSpan="7" style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>No payments found.</td></tr>
              )}
              {payments.map((p) => (
                <tr key={p.id}>
                  <td><strong>{p.receipt_no}</strong></td>
                  <td>{p.payment_date}</td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{p.member_name}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{p.member_code} • {p.member_phone}</div>
                  </td>
                  <td>
                    <div>{p.plan_name || '—'}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{p.payment_type}</div>
                  </td>
                  <td><span className="badge badge-neutral">{p.payment_mode}</span></td>
                  <td><strong style={{ color: 'var(--success)' }}>{formatINR(p.amount)}</strong></td>
                  <td>
                    <button className="btn btn-secondary btn-sm" onClick={() => onViewReceipt(p)}>
                      <Printer size={14} /> Receipt
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
