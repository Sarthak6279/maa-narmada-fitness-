import React, { useState } from 'react';
import { QrCode, Camera, Printer, ExternalLink, Search } from 'lucide-react';
import QrScannerModal from '../components/QrScannerModal.jsx';
import GateQrPosterModal from '../components/GateQrPosterModal.jsx';
import MemberQrCard from '../components/MemberQrCard.jsx';

export default function QrCenter({ members, onOpenKiosk, onAttendanceMarked, notify }) {
  const [showScanner, setShowScanner] = useState(false);
  const [showGateQr, setShowGateQr] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState(members[0]?.id || '');

  const selectedMember = members.find((m) => String(m.id) === String(selectedMemberId));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="grid-2">
        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
          <div>
            <h3 className="card-title"><Printer size={18} color="#ea580c" /> 1. Gym Entrance Gate QR Poster</h3>
            <p style={{ fontSize: 13.5, color: 'var(--text-muted)', marginTop: 6 }}>
              Print and paste this QR code at your gym entrance or reception desk. When members or visitors scan it with their phone camera, they see two options:
              <strong> Mark Daily Attendance (by Name)</strong> and <strong>New Member Registration</strong>.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button className="btn btn-primary" onClick={() => setShowGateQr(true)}>
              <QrCode size={16} /> View & Print Gate QR Poster
            </button>
            <button className="btn btn-secondary" onClick={onOpenKiosk}>
              <ExternalLink size={16} /> Preview Phone Kiosk Screen
            </button>
          </div>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
          <div>
            <h3 className="card-title"><Camera size={18} color="#16a34a" /> 2. Scan Member QR Card (Desk Camera)</h3>
            <p style={{ fontSize: 13.5, color: 'var(--text-muted)', marginTop: 6 }}>
              Use your laptop webcam or a USB QR scanner at the front desk to scan a member's personal QR ID card for instant Check-In / Check-Out.
            </p>
          </div>
          <div>
            <button className="btn btn-success" onClick={() => setShowScanner(true)}>
              <Camera size={16} /> Open Camera QR Scanner
            </button>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title"><Search size={17} color="#ea580c" /> 3. Generate / Print Member Personal QR ID Card</h3>
          <select
            className="select"
            style={{ maxWidth: 320 }}
            value={selectedMemberId}
            onChange={(e) => setSelectedMemberId(e.target.value)}
          >
            {members.map((m) => (
              <option key={m.id} value={m.id}>{m.name} ({m.member_code})</option>
            ))}
          </select>
        </div>
        {selectedMember && <MemberQrCard member={selectedMember} />}
      </div>

      {showScanner && (
        <QrScannerModal
          onClose={() => setShowScanner(false)}
          onAttendanceMarked={onAttendanceMarked}
          notify={notify}
        />
      )}

      {showGateQr && (
        <GateQrPosterModal
          onClose={() => setShowGateQr(false)}
          onOpenKioskPreview={() => {
            setShowGateQr(false);
            onOpenKiosk();
          }}
        />
      )}
    </div>
  );
}
