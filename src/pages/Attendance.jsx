import React, { useEffect, useState } from 'react';
import { Search, LogIn, LogOut, Download, Calendar, QrCode, Printer } from 'lucide-react';
import { api, downloadCSV, formatINR } from '../api.js';
import QrScannerModal from '../components/QrScannerModal.jsx';
import GateQrPosterModal from '../components/GateQrPosterModal.jsx';

export default function Attendance({ notify, onOpenMember, onOpenKiosk }) {
  const today = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(today);
  const [logs, setLogs] = useState([]);
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState([]);
  const [showScanner, setShowScanner] = useState(false);
  const [showGateQr, setShowGateQr] = useState(false);

  const loadLogs = async () => {
    const data = await api(`/api/attendance?date=${date}`);
    setLogs(data);
  };

  useEffect(() => {
    loadLogs();
  }, [date]);

  useEffect(() => {
    const t = setTimeout(async () => {
      if (!query.trim()) {
        setMatches([]);
        return;
      }
      const res = await api(`/api/members?q=${encodeURIComponent(query)}`);
      setMatches(res.slice(0, 6));
    }, 150);
    return () => clearTimeout(t);
  }, [query]);

  const handleCheckIn = async (member) => {
    try {
      await api('/api/attendance/check-in', {
        method: 'POST',
        body: JSON.stringify({ member_id: member.id, batch: member.batch })
      });
      notify(`${member.name} checked in!`);
      setQuery('');
      setMatches([]);
      setDate(today);
      loadLogs();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleCheckOut = async (row) => {
    try {
      await api(`/api/attendance/${row.id}/check-out`, { method: 'POST' });
      notify(`${row.name} checked out`);
      loadLogs();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleExport = () => {
    downloadCSV(`attendance-${date}.csv`, logs.map((l) => ({
      Date: l.date,
      MemberCode: l.member_code,
      Name: l.name,
      Phone: l.phone,
      Batch: l.batch,
      CheckIn: l.check_in_time,
      CheckOut: l.check_out_time || 'In Gym'
    })));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Fast Desk Check-In */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title"><LogIn size={18} color="#ea580c" /> Quick Check-In Desk</h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <button className="btn btn-secondary btn-sm" onClick={() => setShowGateQr(true)}>
              <Printer size={15} /> Gate QR Poster
            </button>
            <button className="btn btn-primary btn-sm" onClick={() => setShowScanner(true)}>
              <QrCode size={15} /> Scan Member QR
            </button>
          </div>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!query.trim()) return;
            try {
              const res = await api('/api/attendance/qr-check-in', {
                method: 'POST',
                body: JSON.stringify({ code: query.trim() })
              });
              notify(res.message);
              setQuery('');
              setMatches([]);
              setDate(today);
              loadLogs();
            } catch (err) {
              if (matches.length === 1) {
                handleCheckIn(matches[0]);
              } else {
                notify(err.message, true);
              }
            }
          }}
          className="search-box"
          style={{ maxWidth: '100%' }}
        >
          <Search size={16} />
          <input
            className="input"
            placeholder="Scan QR / type Member ID (MNF-001) & press Enter, or search Name / Phone..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
        </form>

        {matches.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12, marginTop: 14 }}>
            {matches.map((m) => (
              <div key={m.id} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, background: 'var(--surface-alt)' }}>
                <div>
                  <div style={{ fontWeight: 700 }}>{m.name} <span className="badge badge-neutral">{m.member_code}</span></div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                    <span className={`badge badge-${m.computed_status}`}>{m.computed_status}</span> • Valid till {m.end_date}
                  </div>
                  {Number(m.balance_due) > 0 && (
                    <div style={{ fontSize: 12, color: 'var(--danger)', fontWeight: 600, marginTop: 3 }}>
                      Balance Due: {formatINR(m.balance_due)}
                    </div>
                  )}
                </div>
                <button className="btn btn-primary btn-sm" onClick={() => handleCheckIn(m)}>
                  <LogIn size={14} /> Check In
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Daily Register Table */}
      <div className="card">
        <div className="toolbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Calendar size={17} color="#ea580c" />
            <strong>Attendance Register ({logs.length} check-ins)</strong>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <input type="date" className="input" style={{ width: 165 }} value={date} onChange={(e) => setDate(e.target.value)} />
            <button className="btn btn-secondary" onClick={handleExport}>
              <Download size={15} /> Export CSV
            </button>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Member ID</th>
                <th>Name</th>
                <th>Batch</th>
                <th>Check-In</th>
                <th>Check-Out</th>
                <th>Membership</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {logs.length === 0 && (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: 26, color: 'var(--text-muted)' }}>
                    No attendance records for {date}.
                  </td>
                </tr>
              )}
              {logs.map((l) => (
                <tr key={l.id}>
                  <td><strong>{l.member_code}</strong></td>
                  <td>
                    <span style={{ fontWeight: 600, cursor: 'pointer', color: 'var(--primary)' }} onClick={() => onOpenMember(l.member_id)}>
                      {l.name}
                    </span>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{l.phone}</div>
                  </td>
                  <td>{l.batch}</td>
                  <td><span className="badge badge-active">{l.check_in_time}</span></td>
                  <td>{l.check_out_time ? <span className="badge badge-neutral">{l.check_out_time}</span> : <span style={{ color: '#ea580c', fontWeight: 600 }}>In Gym</span>}</td>
                  <td>
                    {l.end_date < today ? <span className="badge badge-expired">Expired</span> : <span className="badge badge-active">Valid</span>}
                  </td>
                  <td>
                    {!l.check_out_time && (
                      <button className="btn btn-secondary btn-sm" onClick={() => handleCheckOut(l)}>
                        <LogOut size={14} /> Check Out
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showScanner && (
        <QrScannerModal
          onClose={() => setShowScanner(false)}
          onAttendanceMarked={() => {
            setDate(today);
            loadLogs();
          }}
          notify={notify}
        />
      )}

      {showGateQr && (
        <GateQrPosterModal
          onClose={() => setShowGateQr(false)}
          onOpenKioskPreview={() => {
            setShowGateQr(false);
            if (onOpenKiosk) onOpenKiosk();
          }}
        />
      )}
    </div>
  );
}
