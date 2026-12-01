import React, { useEffect, useState } from 'react';
import { Plus, UserPlus, Trash2, Download, Save, MessageCircle } from 'lucide-react';
import { api, formatINR, whatsappUrl } from '../api.js';

export function EnquiriesPage({ plans, onConvertToMember, notify }) {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ name: '', phone: '', interested_plan: 'Monthly Basic', preferred_shift: 'Morning', source: 'Walk-in', follow_up_date: new Date().toISOString().slice(0, 10), notes: '' });

  const load = async () => setItems(await api('/api/enquiries'));
  useEffect(() => { load(); }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      await api('/api/enquiries', { method: 'POST', body: JSON.stringify(form) });
      notify('Walk-in enquiry added!');
      setForm({ name: '', phone: '', interested_plan: 'Monthly Basic', preferred_shift: 'Morning', source: 'Walk-in', follow_up_date: new Date().toISOString().slice(0, 10), notes: '' });
      load();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const updateStatus = async (id, status) => {
    await api(`/api/enquiries/${id}`, { method: 'PUT', body: JSON.stringify({ status }) });
    load();
  };

  const remove = async (id) => {
    await api(`/api/enquiries/${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <form onSubmit={handleAdd} className="card">
        <h3 className="card-title" style={{ marginBottom: 12 }}><Plus size={17} color="#ea580c" /> Add Walk-in / Phone Enquiry</h3>
        <div className="form-grid">
          <input className="input" placeholder="Visitor Name *" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input className="input" placeholder="Phone Number *" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <select className="select" value={form.interested_plan} onChange={(e) => setForm({ ...form, interested_plan: e.target.value })}>
            {plans.map((p) => <option key={p.id} value={p.name}>{p.name} ({formatINR(p.price)})</option>)}
          </select>
          <select className="select" value={form.preferred_shift} onChange={(e) => setForm({ ...form, preferred_shift: e.target.value })}>
            <option>Morning</option>
            <option>Evening</option>
            <option>Flexible</option>
          </select>
          <input className="input" placeholder="Source (Walk-in, Instagram, Friend...)" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} />
          <input className="input" type="date" value={form.follow_up_date} onChange={(e) => setForm({ ...form, follow_up_date: e.target.value })} />
          <input className="input form-field full" placeholder="Notes / Requirements" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </div>
        <button type="submit" className="btn btn-primary" style={{ marginTop: 12 }}>Save Enquiry</button>
      </form>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Visitor</th>
                <th>Interested Plan</th>
                <th>Source & Follow-up</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <strong>{item.name}</strong>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{item.phone} • {item.preferred_shift}</div>
                    {item.notes && <div style={{ fontSize: 12, color: '#475569' }}>{item.notes}</div>}
                  </td>
                  <td>{item.interested_plan}</td>
                  <td>
                    <div>{item.source}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Follow-up: {item.follow_up_date}</div>
                  </td>
                  <td>
                    <select className="select" style={{ width: 130 }} value={item.status} onChange={(e) => updateStatus(item.id, e.target.value)}>
                      <option>New</option>
                      <option>Follow-up</option>
                      <option>Converted</option>
                      <option>Lost</option>
                    </select>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="btn btn-primary btn-sm" onClick={() => onConvertToMember(item)}>
                        <UserPlus size={14} /> Convert
                      </button>
                      <a
                        className="btn btn-whatsapp btn-sm"
                        href={whatsappUrl(item.phone, `Namaste ${item.name}! Thank you for visiting Maa Narmada Fitness. Let us know when you would like to start your fitness journey!`)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <MessageCircle size={14} />
                      </a>
                      <button className="btn btn-danger btn-sm" onClick={() => remove(item.id)}>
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
    </div>
  );
}

export function PlansTrainersPage({ plans, trainers, onRefresh, notify }) {
  const [planForm, setPlanForm] = useState({ name: '', duration_days: 30, price: '', description: '' });
  const [trainerForm, setTrainerForm] = useState({ name: '', phone: '', specialization: 'Strength & Conditioning', shift: 'Morning', salary: '' });

  const addPlan = async (e) => {
    e.preventDefault();
    try {
      await api('/api/plans', { method: 'POST', body: JSON.stringify(planForm) });
      notify('Plan added!');
      setPlanForm({ name: '', duration_days: 30, price: '', description: '' });
      onRefresh();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const togglePlan = async (p) => {
    await api(`/api/plans/${p.id}`, { method: 'PUT', body: JSON.stringify({ is_active: p.is_active ? 0 : 1 }) });
    onRefresh();
  };

  const addTrainer = async (e) => {
    e.preventDefault();
    try {
      await api('/api/trainers', { method: 'POST', body: JSON.stringify(trainerForm) });
      notify('Trainer added!');
      setTrainerForm({ name: '', phone: '', specialization: 'Strength & Conditioning', shift: 'Morning', salary: '' });
      onRefresh();
    } catch (err) {
      notify(err.message, true);
    }
  };

  return (
    <div className="grid-2">
      <div className="card">
        <h3 className="card-title" style={{ marginBottom: 14 }}>Membership Plans</h3>
        <form onSubmit={addPlan} style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
          <div className="form-grid">
            <input className="input" placeholder="Plan Name *" required value={planForm.name} onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })} />
            <input className="input" type="number" placeholder="Duration (days) *" required value={planForm.duration_days} onChange={(e) => setPlanForm({ ...planForm, duration_days: e.target.value })} />
            <input className="input" type="number" placeholder="Price (₹) *" required value={planForm.price} onChange={(e) => setPlanForm({ ...planForm, price: e.target.value })} />
            <input className="input" placeholder="Description" value={planForm.description} onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })} />
          </div>
          <button type="submit" className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }}>Add Plan</button>
        </form>
        <table>
          <thead>
            <tr><th>Plan</th><th>Days</th><th>Fee</th><th>Status</th></tr>
          </thead>
          <tbody>
            {plans.map((p) => (
              <tr key={p.id}>
                <td><strong>{p.name}</strong><div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{p.description}</div></td>
                <td>{p.duration_days}d</td>
                <td><strong>{formatINR(p.price)}</strong></td>
                <td>
                  <button className={`btn btn-sm ${p.is_active ? 'btn-secondary' : 'btn-danger'}`} onClick={() => togglePlan(p)}>
                    {p.is_active ? 'Active' : 'Disabled'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3 className="card-title" style={{ marginBottom: 14 }}>Trainers & Staff</h3>
        <form onSubmit={addTrainer} style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
          <div className="form-grid">
            <input className="input" placeholder="Trainer Name *" required value={trainerForm.name} onChange={(e) => setTrainerForm({ ...trainerForm, name: e.target.value })} />
            <input className="input" placeholder="Phone *" required value={trainerForm.phone} onChange={(e) => setTrainerForm({ ...trainerForm, phone: e.target.value })} />
            <input className="input" placeholder="Specialization" value={trainerForm.specialization} onChange={(e) => setTrainerForm({ ...trainerForm, specialization: e.target.value })} />
            <input className="input" type="number" placeholder="Monthly Salary (₹)" value={trainerForm.salary} onChange={(e) => setTrainerForm({ ...trainerForm, salary: e.target.value })} />
          </div>
          <button type="submit" className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }}>Add Trainer</button>
        </form>
        <table>
          <thead>
            <tr><th>Trainer</th><th>Shift</th><th>Salary</th></tr>
          </thead>
          <tbody>
            {trainers.map((t) => (
              <tr key={t.id}>
                <td><strong>{t.name}</strong><div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{t.phone} • {t.specialization}</div></td>
                <td>{t.shift}</td>
                <td>{formatINR(t.salary)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ExpensesSettingsPage({ settings, onSettingsSaved, notify }) {
  const [expenses, setExpenses] = useState([]);
  const [expForm, setExpForm] = useState({ title: '', category: 'Rent', amount: '', expense_date: new Date().toISOString().slice(0, 10), payment_mode: 'Cash', notes: '' });
  const [cfg, setCfg] = useState(settings || {});
  const [authForm, setAuthForm] = useState({ current_password: '', new_username: settings?.admin_username || 'admin', new_password: '' });

  const loadExpenses = async () => setExpenses(await api('/api/expenses'));
  useEffect(() => { loadExpenses(); }, []);
  useEffect(() => {
    setCfg(settings || {});
    if (settings?.admin_username) {
      setAuthForm((prev) => ({ ...prev, new_username: settings.admin_username }));
    }
  }, [settings]);

  const addExpense = async (e) => {
    e.preventDefault();
    try {
      await api('/api/expenses', { method: 'POST', body: JSON.stringify(expForm) });
      notify('Expense recorded');
      setExpForm({ title: '', category: 'Rent', amount: '', expense_date: new Date().toISOString().slice(0, 10), payment_mode: 'Cash', notes: '' });
      loadExpenses();
      onSettingsSaved();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const deleteExpense = async (id) => {
    await api(`/api/expenses/${id}`, { method: 'DELETE' });
    loadExpenses();
    onSettingsSaved();
  };

  const saveSettings = async (e) => {
    e.preventDefault();
    try {
      await api('/api/settings', { method: 'PUT', body: JSON.stringify(cfg) });
      notify('Gym settings saved!');
      onSettingsSaved();
    } catch (err) {
      notify(err.message, true);
    }
  };

  return (
    <div className="grid-2">
      <div className="card">
        <h3 className="card-title" style={{ marginBottom: 12 }}>Expense Register</h3>
        <form onSubmit={addExpense} className="form-grid" style={{ marginBottom: 16 }}>
          <input className="input" placeholder="Expense Title *" required value={expForm.title} onChange={(e) => setExpForm({ ...expForm, title: e.target.value })} />
          <select className="select" value={expForm.category} onChange={(e) => setExpForm({ ...expForm, category: e.target.value })}>
            <option>Rent</option>
            <option>Electricity</option>
            <option>Maintenance</option>
            <option>Salary</option>
            <option>Equipment</option>
            <option>Other</option>
          </select>
          <input className="input" type="number" placeholder="Amount (₹) *" required value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })} />
          <input className="input" type="date" value={expForm.expense_date} onChange={(e) => setExpForm({ ...expForm, expense_date: e.target.value })} />
          <button type="submit" className="btn btn-primary btn-sm">Add Expense</button>
        </form>

        <table>
          <thead>
            <tr><th>Date</th><th>Title</th><th>Category</th><th>Amount</th><th></th></tr>
          </thead>
          <tbody>
            {expenses.map((ex) => (
              <tr key={ex.id}>
                <td>{ex.expense_date}</td>
                <td><strong>{ex.title}</strong></td>
                <td><span className="badge badge-neutral">{ex.category}</span></td>
                <td style={{ color: 'var(--danger)', fontWeight: 700 }}>{formatINR(ex.amount)}</td>
                <td>
                  <button className="btn btn-danger btn-sm" onClick={() => deleteExpense(ex.id)}><Trash2 size={13} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3 className="card-title" style={{ marginBottom: 12 }}>Gym Profile & Backup</h3>
        <form onSubmit={saveSettings} className="form-grid">
          <div className="form-field full">
            <label>Gym Name</label>
            <input className="input" value={cfg.gym_name || ''} onChange={(e) => setCfg({ ...cfg, gym_name: e.target.value })} />
          </div>
          <div className="form-field full">
            <label>Tagline</label>
            <input className="input" value={cfg.tagline || ''} onChange={(e) => setCfg({ ...cfg, tagline: e.target.value })} />
          </div>
          <div className="form-field">
            <label>Phone</label>
            <input className="input" value={cfg.phone || ''} onChange={(e) => setCfg({ ...cfg, phone: e.target.value })} />
          </div>
          <div className="form-field">
            <label>UPI ID (for receipts)</label>
            <input className="input" value={cfg.upi_id || ''} onChange={(e) => setCfg({ ...cfg, upi_id: e.target.value })} />
          </div>
          <div className="form-field full">
            <label>Address</label>
            <input className="input" value={cfg.address || ''} onChange={(e) => setCfg({ ...cfg, address: e.target.value })} />
          </div>
          <div className="form-field">
            <label>Opening Hours</label>
            <input className="input" value={cfg.opening_hours || ''} onChange={(e) => setCfg({ ...cfg, opening_hours: e.target.value })} />
          </div>
          <div className="form-field">
            <label>Default Admission Fee (₹)</label>
            <input className="input" value={cfg.admission_fee || ''} onChange={(e) => setCfg({ ...cfg, admission_fee: e.target.value })} />
          </div>
          <div className="form-field full" style={{ display: 'flex', flexDirection: 'row', gap: 10, marginTop: 6 }}>
            <button type="submit" className="btn btn-primary"><Save size={15} /> Save Settings</button>
            <a className="btn btn-secondary" href="/api/backup" download><Download size={15} /> Download Full JSON Backup</a>
          </div>
        </form>

        <div style={{ borderTop: '1px solid var(--border)', marginTop: 20, paddingTop: 16 }}>
          <h4 style={{ margin: '0 0 10px', fontSize: 14 }}>Admin Login ID & Password</h4>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api('/api/auth/credentials', { method: 'PUT', body: JSON.stringify(authForm) });
                notify('Admin login credentials updated!');
                setAuthForm((prev) => ({ ...prev, current_password: '', new_password: '' }));
                onSettingsSaved();
              } catch (err) {
                notify(err.message, true);
              }
            }}
            className="form-grid"
          >
            <div className="form-field">
              <label>Current Password *</label>
              <input className="input" type="password" required value={authForm.current_password} onChange={(e) => setAuthForm({ ...authForm, current_password: e.target.value })} />
            </div>
            <div className="form-field">
              <label>New Login ID *</label>
              <input className="input" required value={authForm.new_username} onChange={(e) => setAuthForm({ ...authForm, new_username: e.target.value })} />
            </div>
            <div className="form-field full">
              <label>New Password (leave blank to keep current)</label>
              <input className="input" type="password" value={authForm.new_password} onChange={(e) => setAuthForm({ ...authForm, new_password: e.target.value })} placeholder="Minimum 4 characters" />
            </div>
            <div className="form-field full">
              <button type="submit" className="btn btn-secondary btn-sm" style={{ alignSelf: 'flex-start' }}>Update Admin Login</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
