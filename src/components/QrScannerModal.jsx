import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { X, Camera, CheckCircle2, AlertTriangle } from 'lucide-react';
import { api, formatINR } from '../api.js';

function playBeep(success = true) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = success ? 880 : 300;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.14);
  } catch {
    // Ignore audio errors
  }
}

export default function QrScannerModal({ onClose, onAttendanceMarked, notify }) {
  const scannerRef = useRef(null);
  const lastScanRef = useRef({ code: '', time: 0 });
  const [cameraError, setCameraError] = useState('');
  const [lastResult, setLastResult] = useState(null);
  const [manualCode, setManualCode] = useState('');

  const handleScanCode = async (decodedText) => {
    const now = Date.now();
    if (lastScanRef.current.code === decodedText && now - lastScanRef.current.time < 3000) {
      return;
    }
    lastScanRef.current = { code: decodedText, time: now };

    try {
      const res = await api('/api/attendance/qr-check-in', {
        method: 'POST',
        body: JSON.stringify({ code: decodedText })
      });
      playBeep(true);
      setLastResult({ ok: true, ...res });
      notify(res.message);
      onAttendanceMarked();
    } catch (err) {
      playBeep(false);
      setLastResult({ ok: false, error: err.message });
      notify(err.message, true);
    }
  };

  useEffect(() => {
    let mounted = true;
    const qr = new Html5Qrcode('mnf-qr-reader');
    scannerRef.current = qr;

    qr.start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: { width: 240, height: 240 } },
      (decodedText) => {
        if (mounted) handleScanCode(decodedText);
      },
      () => {}
    ).catch((err) => {
      if (mounted) {
        setCameraError(err?.message || 'Camera access unavailable. You can still use a USB QR scanner or type the Member ID below.');
      }
    });

    return () => {
      mounted = false;
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {}).finally(() => {
          try {
            scannerRef.current.clear();
          } catch {
            // ignore
          }
        });
      }
    };
  }, []);

  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    handleScanCode(manualCode.trim());
    setManualCode('');
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Camera size={18} color="#ea580c" /> QR Attendance Scanner
          </h3>
          <button className="btn btn-secondary btn-sm" onClick={onClose}>
            <X size={16} /> Close
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            Point a member's **Maa Narmada Fitness QR Card** at the camera. First scan checks in; second scan checks out.
          </div>

          <div
            id="mnf-qr-reader"
            style={{
              width: '100%',
              minHeight: 260,
              borderRadius: 12,
              overflow: 'hidden',
              background: '#0f172a',
              border: '1px solid var(--border)'
            }}
          />

          {cameraError && (
            <div style={{ padding: 12, borderRadius: 8, background: '#fef3c7', color: '#92400e', fontSize: 13 }}>
              {cameraError}
            </div>
          )}

          {lastResult && (
            <div
              style={{
                padding: 14,
                borderRadius: 10,
                background: lastResult.ok ? '#dcfce7' : '#fee2e2',
                border: `1px solid ${lastResult.ok ? '#86efac' : '#fca5a5'}`,
                display: 'flex',
                alignItems: 'flex-start',
                gap: 10
              }}
            >
              {lastResult.ok ? <CheckCircle2 size={20} color="#16a34a" /> : <AlertTriangle size={20} color="#dc2626" />}
              <div style={{ flex: 1 }}>
                {lastResult.ok ? (
                  <>
                    <div style={{ fontWeight: 700, color: '#14532d' }}>{lastResult.message}</div>
                    <div style={{ fontSize: 12.5, color: '#166534', marginTop: 3 }}>
                      Plan: {lastResult.member.plan_name} • Valid till {lastResult.member.end_date} ({lastResult.member.computed_status.toUpperCase()})
                    </div>
                    {Number(lastResult.member.balance_due) > 0 && (
                      <div style={{ fontSize: 12.5, color: '#dc2626', fontWeight: 700, marginTop: 3 }}>
                        Pending Balance Due: {formatINR(lastResult.member.balance_due)}
                      </div>
                    )}
                  </>
                ) : (
                  <div style={{ fontWeight: 700, color: '#991b1b' }}>{lastResult.error}</div>
                )}
              </div>
            </div>
          )}

          <form onSubmit={handleManualSubmit} style={{ display: 'flex', gap: 8 }}>
            <input
              className="input"
              placeholder="Or scan with USB QR gun / enter Member ID (e.g. MNF-001)..."
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
            />
            <button type="submit" className="btn btn-primary">Mark</button>
          </form>
        </div>
      </div>
    </div>
  );
}
