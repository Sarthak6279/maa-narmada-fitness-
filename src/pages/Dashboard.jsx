import React from 'react';
import {
  Users, UserCheck, AlertTriangle, IndianRupee, TrendingUp,
  MessageCircle, Clock, UserPlus, CheckSquare, QrCode
} from 'lucide-react';
import { formatINR, whatsappUrl } from '../api.js';

export default function Dashboard({ data, onNavigate, onNewMember, onOpenMember }) {
  if (!data) return <div className="card">Loading Maa Narmada Fitness dashboard...</div>;

  const { stats, expiringMembers, expiredMembers, dueMembers, trend, paymentModes } = data;
  const maxCheckins = Math.max(1, ...trend.map((t) => t.checkins));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* KPI Row */}
      <div className="grid-4">
        <div className="card kpi-card">
          <div>
            <div className="kpi-label">Active Members</div>
            <div className="kpi-value">{stats.activeCount}</div>
            <div className="kpi-sub">Total Registered: {stats.totalMembers}</div>
          </div>
          <div className="kpi-icon" style={{ background: '#fff7ed', color: '#ea580c' }}>
            <Users size={22} />
          </div>
        </div>

        <div className="card kpi-card">
          <div>
            <div className="kpi-label">Today's Check-ins</div>
            <div className="kpi-value">{stats.todayCheckins}</div>
            <div className="kpi-sub">Open Enquiries: {stats.openEnquiries}</div>
          </div>
          <div className="kpi-icon" style={{ background: '#dcfce7', color: '#16a34a' }}>
            <UserCheck size={22} />
          </div>
        </div>

        <div className="card kpi-card">
          <div>
            <div className="kpi-label">Expiring (7 Days)</div>
            <div className="kpi-value" style={{ color: stats.expiringCount > 0 ? 'var(--warning)' : 'var(--text)' }}>
              {stats.expiringCount}
            </div>
            <div className="kpi-sub">Expired: {stats.expiredCount} members</div>
          </div>
          <div className="kpi-icon" style={{ background: '#fef3c7', color: '#d97706' }}>
            <AlertTriangle size={22} />
          </div>
        </div>

        <div className="card kpi-card">
          <div>
            <div className="kpi-label">This Month Revenue</div>
            <div className="kpi-value" style={{ color: 'var(--success)' }}>{formatINR(stats.monthRevenue)}</div>
            <div className="kpi-sub">
              Today: {formatINR(stats.todayRevenue)} • Net: {formatINR(stats.netProfit)}
            </div>
          </div>
          <div className="kpi-icon" style={{ background: '#dbeafe', color: '#2563eb' }}>
            <IndianRupee size={22} />
          </div>
        </div>
      </div>

      {/* Quick Actions Banner */}
      <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, background: 'linear-gradient(90deg, #0f172a, #1e293b)', color: '#fff' }}>
        <div>
          <strong style={{ fontSize: 15 }}>Front Desk Quick Actions</strong>
          <div style={{ fontSize: 12.5, color: '#cbd5e1', marginTop: 2 }}>
            Pending Fee Balance across gym: <strong style={{ color: '#fb923c' }}>{formatINR(stats.totalPendingDue)}</strong>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn btn-primary" onClick={onNewMember}>
            <UserPlus size={16} /> New Admission
          </button>
          <button className="btn btn-secondary" onClick={() => onNavigate('attendance')}>
            <CheckSquare size={16} /> Mark Attendance
          </button>
          <button className="btn btn-secondary" onClick={() => onNavigate('qr')}>
            <QrCode size={16} /> QR Scanner & Poster
          </button>
          <button className="btn btn-secondary" onClick={() => onNavigate('payments')}>
            <IndianRupee size={16} /> Fee Register
          </button>
        </div>
      </div>

      {/* Charts + Payment Mode */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title"><TrendingUp size={17} color="#ea580c" /> 7-Day Attendance Trend</h3>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Daily Check-ins</span>
          </div>
          <div className="chart-bars">
            {trend.map((t) => {
              const pct = Math.round((t.checkins / maxCheckins) * 100);
              return (
                <div className="chart-col" key={t.date} title={`${t.date}: ${t.checkins} check-ins, ${formatINR(t.revenue)}`}>
                  <span style={{ fontSize: 11, fontWeight: 700 }}>{t.checkins}</span>
                  <div className="chart-bar" style={{ height: `${Math.max(8, pct)}%` }} />
                  <span className="chart-label">{t.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title"><IndianRupee size={17} color="#16a34a" /> Monthly Collection & Expenses</h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {paymentModes.length === 0 && <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No payments recorded this month yet.</p>}
            {paymentModes.map((pm) => (
              <div key={pm.payment_mode} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 12px', background: 'var(--surface-alt)', borderRadius: 8 }}>
                <span style={{ fontWeight: 600 }}>{pm.payment_mode}</span>
                <span style={{ fontWeight: 700, color: 'var(--success)' }}>{formatINR(pm.total)}</span>
              </div>
            ))}
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 12px', background: '#fef2f2', borderRadius: 8, marginTop: 4 }}>
              <span style={{ fontWeight: 600, color: '#991b1b' }}>Monthly Expenses</span>
              <span style={{ fontWeight: 700, color: '#dc2626' }}>-{formatINR(stats.monthExpenses)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Alerts: Expiring Soon & Balance Due */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title"><Clock size={17} color="#d97706" /> Expiring Soon & Expired</h3>
            <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('members')}>View All</button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[...expiringMembers, ...expiredMembers].slice(0, 6).map((m) => (
              <div key={m.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '10px 12px', border: '1px solid var(--border)', borderRadius: 9 }}>
                <div style={{ cursor: 'pointer' }} onClick={() => onOpenMember(m.id)}>
                  <div style={{ fontWeight: 700 }}>{m.name} <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>({m.member_code})</span></div>
                  <div style={{ fontSize: 12, color: m.days_left < 0 ? 'var(--danger)' : 'var(--warning)' }}>
                    {m.days_left < 0 ? `Expired ${Math.abs(m.days_left)} days ago` : `Expires in ${m.days_left} days (${m.end_date})`}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <a
                    className="btn btn-whatsapp btn-sm"
                    href={whatsappUrl(m.phone, `Namaste ${m.name}! Maa Narmada Fitness ki taraf se reminder: aapka gym membership ${m.end_date} ko expire ho raha hai. Kripya renew karwayein!`)}
                    target="_blank"
                    rel="noreferrer"
                    title="Send WhatsApp Reminder"
                  >
                    <MessageCircle size={14} /> Remind
                  </a>
                  <button className="btn btn-primary btn-sm" onClick={() => onOpenMember(m.id)}>Renew</button>
                </div>
              </div>
            ))}
            {expiringMembers.length === 0 && expiredMembers.length === 0 && (
              <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>All memberships are up to date!</p>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title"><IndianRupee size={17} color="#dc2626" /> Pending Balance Due</h3>
            <span className="badge badge-expired">{dueMembers.length} members</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {dueMembers.map((m) => (
              <div key={m.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', border: '1px solid var(--border)', borderRadius: 9 }}>
                <div>
                  <div style={{ fontWeight: 700 }}>{m.name} <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>({m.member_code})</span></div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{m.phone} • {m.plan_name}</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <strong style={{ color: 'var(--danger)' }}>{formatINR(m.balance_due)}</strong>
                  <button className="btn btn-success btn-sm" onClick={() => onOpenMember(m.id)}>Collect</button>
                </div>
              </div>
            ))}
            {dueMembers.length === 0 && (
              <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>Zero pending fee balances!</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
