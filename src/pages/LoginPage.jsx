import React, { useState } from 'react';
import { Lock, Dumbbell, LogIn, QrCode } from 'lucide-react';
import { api } from '../api.js';

export default function LoginPage({ onLogin, onOpenKiosk }) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password })
      });
      localStorage.setItem('mnf_token', res.token);
      onLogin(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)', padding: 20 }}>
      <div className="card" style={{ width: '100%', maxWidth: 410, padding: 28 }}>
        <div style={{ textAlign: 'center', marginBottom: 22 }}>
          <div style={{ width: 54, height: 54, borderRadius: 14, background: 'linear-gradient(135deg, #f97316, #dc2626)', display: 'inline-grid', placeItems: 'center', marginBottom: 10 }}>
            <Dumbbell size={28} color="#fff" />
          </div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>Maa Narmada Fitness</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>Admin Digital Register Login</p>
        </div>

        {error && (
          <div style={{ padding: '10px 12px', borderRadius: 8, background: '#fee2e2', color: '#991b1b', fontSize: 13, marginBottom: 14, fontWeight: 600 }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-field">
            <label>Admin Login ID</label>
            <input
              className="input"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter login ID"
              autoFocus
            />
          </div>
          <div className="form-field">
            <label>Password</label>
            <input
              className="input"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={loading} style={{ padding: '11px 16px', marginTop: 4 }}>
            <LogIn size={16} /> {loading ? 'Signing in...' : 'Sign In to Dashboard'}
          </button>
        </form>

        <div style={{ marginTop: 16, padding: '10px 12px', borderRadius: 8, background: '#f8fafc', border: '1px solid var(--border)', fontSize: 12, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 8 }}>
          <Lock size={14} />
          <span>Default Login: <strong>admin</strong> / Password: <strong>admin123</strong> (changeable in Settings)</span>
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={onOpenKiosk}
          style={{ width: '100%', marginTop: 12 }}
        >
          <QrCode size={15} /> Open Member Self-Service Kiosk
        </button>
      </div>
    </div>
  );
}
