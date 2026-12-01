import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, Printer } from 'lucide-react';

export default function MemberQrCard({ member }) {
  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    if (!member?.member_code) return;
    QRCode.toDataURL(`MNF:${member.member_code}`, {
      width: 220,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' }
    }).then(setQrDataUrl).catch(() => {});
  }, [member?.member_code]);

  if (!member) return null;

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `${member.member_code}-${member.name.replace(/\s+/g, '_')}-QR.png`;
    link.click();
  };

  return (
    <div className="card receipt-print-area" style={{ maxWidth: 360, margin: '0 auto', textAlign: 'center', border: '2px solid #0f172a' }}>
      <div style={{ background: 'linear-gradient(135deg, #0f172a, #1e293b)', color: '#fff', padding: '12px 14px', borderRadius: 8, marginBottom: 14 }}>
        <div style={{ fontSize: 15, fontWeight: 800, color: '#fb923c' }}>MAA NARMADA FITNESS</div>
        <div style={{ fontSize: 11, color: '#cbd5e1' }}>Digital Membership ID Card</div>
      </div>

      {qrDataUrl && (
        <img
          src={qrDataUrl}
          alt={`QR Code for ${member.member_code}`}
          style={{ width: 190, height: 190, borderRadius: 8, border: '1px solid var(--border)', padding: 6, background: '#fff' }}
        />
      )}

      <div style={{ marginTop: 12 }}>
        <div style={{ fontSize: 18, fontWeight: 800 }}>{member.name}</div>
        <div style={{ fontSize: 14, fontWeight: 700, color: '#ea580c', marginTop: 2 }}>{member.member_code}</div>
        <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 4 }}>
          {member.batch} Batch • {member.plan_name || 'Member'}
        </div>
        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
          Valid Till: <strong>{member.end_date}</strong>
        </div>
      </div>

      <div className="no-print" style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 16 }}>
        <button type="button" className="btn btn-primary btn-sm" onClick={handleDownload}>
          <Download size={14} /> Download QR
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.print()}>
          <Printer size={14} /> Print Card
        </button>
      </div>
    </div>
  );
}
