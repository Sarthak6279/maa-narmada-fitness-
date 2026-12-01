import React from 'react';
import { Printer, X } from 'lucide-react';
import { formatINR } from '../api.js';

export default function ReceiptModal({ payment, settings, onClose }) {
  if (!payment) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header no-print">
          <h3>Fee Receipt — {payment.receipt_no}</h3>
          <button className="btn btn-secondary btn-sm" onClick={onClose}>
            <X size={16} /> Close
          </button>
        </div>

        <div className="modal-body receipt-print-area">
          <div className="receipt-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #0f172a', paddingBottom: 14, marginBottom: 16 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 22, color: '#ea580c' }}>
                  {settings?.gym_name || 'Maa Narmada Fitness'}
                </h2>
                <p style={{ margin: '4px 0 0', fontSize: 12, color: '#475569' }}>
                  {settings?.tagline || 'Strength • Discipline • Transformation'}
                </p>
                <p style={{ margin: '4px 0 0', fontSize: 12, color: '#475569' }}>
                  {settings?.address || 'Narmada Road, Jabalpur'} | {settings?.phone || ''}
                </p>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#64748b' }}>Payment Receipt</div>
                <div style={{ fontSize: 16, fontWeight: 800, marginTop: 2 }}>{payment.receipt_no}</div>
                <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>Date: {payment.payment_date}</div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 18, fontSize: 13.5 }}>
              <div>
                <div style={{ color: '#64748b', fontSize: 11.5 }}>Received From</div>
                <div style={{ fontWeight: 700 }}>{payment.member_name} ({payment.member_code})</div>
                <div style={{ color: '#475569' }}>Phone: {payment.member_phone}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ color: '#64748b', fontSize: 11.5 }}>Membership Plan</div>
                <div style={{ fontWeight: 700 }}>{payment.plan_name || 'Gym Membership'}</div>
                {payment.end_date && <div style={{ color: '#475569' }}>Valid Till: {payment.end_date}</div>}
              </div>
            </div>

            <table style={{ marginBottom: 16 }}>
              <thead>
                <tr>
                  <th>Description</th>
                  <th>Mode</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>{payment.payment_type} — {payment.plan_name || 'Fitness Fee'}</td>
                  <td>{payment.payment_mode}</td>
                  <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatINR(payment.amount)}</td>
                </tr>
                {Number(payment.discount) > 0 && (
                  <tr>
                    <td>Discount Applied</td>
                    <td>—</td>
                    <td style={{ textAlign: 'right', color: '#16a34a' }}>-{formatINR(payment.discount)}</td>
                  </tr>
                )}
              </tbody>
            </table>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 12, borderTop: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: 12.5, color: '#475569' }}>
                {Number(payment.balance_due) > 0 ? (
                  <span style={{ color: '#dc2626', fontWeight: 600 }}>Pending Balance: {formatINR(payment.balance_due)}</span>
                ) : (
                  <span style={{ color: '#16a34a', fontWeight: 600 }}>Paid in Full</span>
                )}
              </div>
              <div style={{ fontSize: 18, fontWeight: 800 }}>
                Total Paid: {formatINR(payment.amount)}
              </div>
            </div>

            {payment.notes && (
              <p style={{ marginTop: 12, fontSize: 12, color: '#64748b' }}>Note: {payment.notes}</p>
            )}

            <div style={{ marginTop: 26, display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: '#64748b' }}>
              <span>UPI: {settings?.upi_id || 'maanarmadafitness@upi'}</span>
              <span>Authorized Signature — Maa Narmada Fitness</span>
            </div>
          </div>
        </div>

        <div className="modal-footer no-print">
          <button className="btn btn-primary" onClick={() => window.print()}>
            <Printer size={16} /> Print Receipt
          </button>
        </div>
      </div>
    </div>
  );
}
