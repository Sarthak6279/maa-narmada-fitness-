import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { X, Printer, Download, ExternalLink } from 'lucide-react';
import { api } from '../api.js';

export default function GateQrPosterModal({ onClose, onOpenKioskPreview }) {
  const [url, setUrl] = useState(`${window.location.origin}/?kiosk=1`);
  const [ips, setIps] = useState([]);
  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    api('/api/network-info').then((info) => {
      setIps(info.ips || []);
      if (window.location.hostname === 'localhost' && info.ips?.length) {
        const port = window.location.port || info.port || 4000;
        setUrl(`http://${info.ips[0].address}:${port}/?kiosk=1`);
      }
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!url) return;
    QRCode.toDataURL(url, { width: 280, margin: 2, color: { dark: '#0f172a', light: '#ffffff' } })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [url]);

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = 'Maa-Narmada-Fitness-Gate-QR.png';
    link.click();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header no-print">
          <h3>Gym Entrance QR Poster (Self-Service)</h3>
          <button className="btn btn-secondary btn-sm" onClick={onClose}><X size={16} /> Close</button>
        </div>

        <div className="modal-body">
          <div className="no-print" style={{ marginBottom: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label style={{ fontSize: 12, fontWeight: 600 }}>QR Target URL (use your Wi-Fi IP so phones can scan):</label>
            <input className="input" value={url} onChange={(e) => setUrl(e.target.value)} />
            {ips.length > 0 && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', fontSize: 12 }}>
                <span style={{ color: 'var(--text-muted)' }}>Detected Wi-Fi IPs:</span>
                {ips.map((ip) => {
                  const candidate = `http://${ip.address}:${window.location.port || 4000}/?kiosk=1`;
                  return (
                    <button key={ip.address} type="button" className="btn btn-secondary btn-sm" onClick={() => setUrl(candidate)}>
                      {ip.address}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="receipt-print-area" style={{ border: '3px solid #0f172a', borderRadius: 16, padding: 26, textAlign: 'center', background: '#fff' }}>
            <div style={{ fontSize: 22, fontWeight: 800, color: '#ea580c' }}>MAA NARMADA FITNESS</div>
            <div style={{ fontSize: 13, color: '#475569', marginTop: 2 }}>Scan QR Code with Your Phone Camera</div>

            {qrDataUrl && (
              <img
                src={qrDataUrl}
                alt="Gym Entrance QR Code"
                style={{ width: 230, height: 230, margin: '18px auto', display: 'block', border: '1px solid #e2e8f0', borderRadius: 12, padding: 8 }}
              />
            )}

            <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap', marginTop: 8 }}>
              <span className="badge badge-active" style={{ padding: '6px 12px', fontSize: 13 }}>1. Mark Daily Attendance (by Name)</span>
              <span className="badge badge-frozen" style={{ padding: '6px 12px', fontSize: 13 }}>2. New Member Registration</span>
            </div>
            <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 14 }}>{url}</div>
          </div>
        </div>

        <div className="modal-footer no-print">
          <button className="btn btn-secondary" onClick={onOpenKioskPreview}>
            <ExternalLink size={15} /> Preview Kiosk Page
          </button>
          <button className="btn btn-secondary" onClick={handleDownload}>
            <Download size={15} /> Download PNG
          </button>
          <button className="btn btn-primary" onClick={() => window.print()}>
            <Printer size={15} /> Print Poster
          </button>
        </div>
      </div>
    </div>
  );
}
