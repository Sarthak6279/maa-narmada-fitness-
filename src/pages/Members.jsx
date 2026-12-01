import React, { useEffect, useState } from 'react';
import { Search, UserPlus, Download, Edit2, Eye, Trash2, MessageCircle } from 'lucide-react';
import { api, downloadCSV, formatINR, whatsappUrl } from '../api.js';

export default function Members({ onNewMember, onEditMember, onOpenMember, refreshKey, notify }) {
  const [members, setMembers] = useState([]);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [batch, setBatch] = useState('all');

  const load = async () => {
    const params = new URLSearchParams({ q, status, batch });
    const data = await api(`/api/members?${params.toString()}`);
    setMembers(data);
  };

  useEffect(() => {
    load();
  }, [q, status, batch, refreshKey]);

  const handleDelete = async (m) => {
    if (!window.confirm(`Delete member ${m.name} (${m.member_code})? This removes their attendance & payment records.`)) return;
    try {
      await api(`/api/members/${m.id}`, { method: 'DELETE' });
      notify('Member removed');
      load();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleExport = () => {
    downloadCSV('maa-narmada-fitness-members.csv', members.map((m) => ({
      MemberCode: m.member_code,
      Name: m.name,
      Phone: m.phone,
      Batch: m.batch,
      Plan: m.plan_name,
      StartDate: m.start_date,
      EndDate: m.end_date,
      Status: m.computed_status,
      Paid: m.amount_paid,
      BalanceDue: m.balance_due,
      Locker: m.locker_no
    })));
  };

  return (
    <div className="card">
      <div className="toolbar">
        <div className="search-box">
          <Search size={16} />
          <input
            className="input"
            placeholder="Search by ID (MNF-001), name, phone, locker..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <select className="select" style={{ width: 150 }} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="expiring">Expiring (7d)</option>
            <option value="expired">Expired</option>
            <option value="frozen">Frozen</option>
          </select>
          <select className="select" style={{ width: 140 }} value={batch} onChange={(e) => setBatch(e.target.value)}>
            <option value="all">All Batches</option>
            <option value="Morning">Morning</option>
            <option value="Evening">Evening</option>
            <option value="Flexible">Flexible</option>
          </select>
          <button className="btn btn-secondary" onClick={handleExport}>
            <Download size={15} /> Export CSV
          </button>
          <button className="btn btn-primary" onClick={onNewMember}>
            <UserPlus size={15} /> New Member
          </button>
        </div>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Member</th>
              <th>Batch & Trainer</th>
              <th>Plan</th>
              <th>Validity</th>
              <th>Status</th>
              <th>Balance Due</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {members.length === 0 && (
              <tr>
                <td colSpan="8" style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)' }}>
                  No members match your filter.
                </td>
              </tr>
            )}
            {members.map((m) => (
              <tr key={m.id}>
                <td><strong>{m.member_code}</strong></td>
                <td>
                  <div style={{ fontWeight: 700, cursor: 'pointer', color: 'var(--primary)' }} onClick={() => onOpenMember(m.id)}>
                    {m.name}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {m.phone} {m.locker_no ? `• Locker ${m.locker_no}` : ''}
                  </div>
                </td>
                <td>
                  <div>{m.batch}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{m.trainer_name || 'Self'}</div>
                </td>
                <td>{m.plan_name || '—'}</td>
                <td>
                  <div>{m.end_date}</div>
                  <div style={{ fontSize: 11.5, color: m.days_left < 0 ? 'var(--danger)' : 'var(--text-muted)' }}>
                    {m.days_left < 0 ? `${Math.abs(m.days_left)}d overdue` : `${m.days_left}d left`}
                  </div>
                </td>
                <td>
                  <span className={`badge badge-${m.computed_status}`}>{m.computed_status}</span>
                </td>
                <td>
                  {Number(m.balance_due) > 0 ? (
                    <strong style={{ color: 'var(--danger)' }}>{formatINR(m.balance_due)}</strong>
                  ) : (
                    <span style={{ color: 'var(--success)', fontSize: 12.5, fontWeight: 600 }}>Cleared</span>
                  )}
                </td>
                <td>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button className="btn btn-secondary btn-sm" title="View Profile & Renew" onClick={() => onOpenMember(m.id)}>
                      <Eye size={14} />
                    </button>
                    <button className="btn btn-secondary btn-sm" title="Edit" onClick={() => onEditMember(m)}>
                      <Edit2 size={14} />
                    </button>
                    <a
                      className="btn btn-whatsapp btn-sm"
                      title="WhatsApp"
                      href={whatsappUrl(m.phone, `Namaste ${m.name} (${m.member_code}) from Maa Narmada Fitness!`)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <MessageCircle size={14} />
                    </a>
                    <button className="btn btn-danger btn-sm" title="Delete" onClick={() => handleDelete(m)}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
