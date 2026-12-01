import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard, Users, CheckSquare, IndianRupee, UserPlus,
  ClipboardList, Dumbbell, Settings, Database, QrCode, LogOut
} from 'lucide-react';
import { api } from './api.js';
import Dashboard from './pages/Dashboard.jsx';
import Members from './pages/Members.jsx';
import Attendance from './pages/Attendance.jsx';
import Payments from './pages/Payments.jsx';
import { EnquiriesPage, PlansTrainersPage, ExpensesSettingsPage } from './pages/Operations.jsx';
import MemberModal from './components/MemberModal.jsx';
import MemberProfileModal from './components/MemberProfileModal.jsx';
import ReceiptModal from './components/ReceiptModal.jsx';
import KioskPortal from './pages/KioskPortal.jsx';
import LoginPage from './pages/LoginPage.jsx';
import QrCenter from './pages/QrCenter.jsx';

const NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'qr', label: 'QR Attendance & Poster', icon: QrCode },
  { id: 'attendance', label: 'Daily Attendance', icon: CheckSquare },
  { id: 'members', label: 'Member Register', icon: Users },
  { id: 'payments', label: 'Fee & Receipts', icon: IndianRupee },
  { id: 'enquiries', label: 'Walk-in Enquiries', icon: ClipboardList },
  { id: 'plans', label: 'Plans & Trainers', icon: Dumbbell },
  { id: 'settings', label: 'Expenses & Settings', icon: Settings }
];

export default function App() {
  const isInitialKiosk = window.location.search.includes('kiosk=1') || window.location.pathname === '/kiosk';
  const [kioskMode, setKioskMode] = useState(isInitialKiosk);
  const [authChecking, setAuthChecking] = useState(!isInitialKiosk);
  const [adminUser, setAdminUser] = useState(null);
  const [page, setPage] = useState('dashboard');
  const [dashboard, setDashboard] = useState(null);
  const [plans, setPlans] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const [members, setMembers] = useState([]);
  const [settings, setSettings] = useState({});
  const [refreshKey, setRefreshKey] = useState(0);

  const [memberModalData, setMemberModalData] = useState(null);
  const [showMemberModal, setShowMemberModal] = useState(false);
  const [profileMemberId, setProfileMemberId] = useState(null);
  const [receiptPayment, setReceiptPayment] = useState(null);
  const [toast, setToast] = useState(null);

  const notify = (msg, isError = false) => {
    setToast({ msg, isError });
    setTimeout(() => setToast(null), 3200);
  };

  const loadCore = async () => {
    try {
      const [d, p, t, m, s] = await Promise.all([
        api('/api/dashboard'),
        api('/api/plans'),
        api('/api/trainers'),
        api('/api/members'),
        api('/api/settings')
      ]);
      setDashboard(d);
      setPlans(p);
      setTrainers(t);
      setMembers(m);
      setSettings(s);
    } catch (err) {
      notify(err.message, true);
    }
  };

  useEffect(() => {
    if (kioskMode) return;
    const token = localStorage.getItem('mnf_token');
    if (!token) {
      setAuthChecking(false);
      return;
    }
    api('/api/auth/me')
      .then((u) => setAdminUser(u))
      .catch(() => {
        localStorage.removeItem('mnf_token');
        setAdminUser(null);
      })
      .finally(() => setAuthChecking(false));
  }, [kioskMode]);

  useEffect(() => {
    if (adminUser && !kioskMode) {
      loadCore();
    }
  }, [refreshKey, adminUser, kioskMode]);

  const handleLogout = async () => {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
    localStorage.removeItem('mnf_token');
    setAdminUser(null);
  };

  const triggerRefresh = () => setRefreshKey((k) => k + 1);

  const openNewMember = (prefill = null) => {
    setMemberModalData(prefill);
    setShowMemberModal(true);
  };

  const activeNav = NAV.find((n) => n.id === page);

  if (kioskMode) {
    return (
      <KioskPortal
        onExitKiosk={() => {
          setKioskMode(false);
          if (window.location.search.includes('kiosk=1') || window.location.pathname === '/kiosk') {
            window.history.replaceState({}, '', '/');
          }
          if (adminUser) triggerRefresh();
        }}
      />
    );
  }

  if (authChecking) {
    return <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>Loading Maa Narmada Fitness...</div>;
  }

  if (!adminUser) {
    return (
      <LoginPage
        onLogin={(u) => setAdminUser(u)}
        onOpenKiosk={() => setKioskMode(true)}
      />
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-badge">MNF</div>
          <div>
            <h1>{settings.gym_name || 'Maa Narmada Fitness'}</h1>
            <p>Digital Gym Register</p>
          </div>
        </div>

        <nav className="nav-list">
          {NAV.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className={`nav-item ${page === item.id ? 'active' : ''}`}
                onClick={() => setPage(item.id)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Database size={13} color="#22c55e" />
            <span>Admin: {adminUser.username}</span>
          </div>
          <button
            className="btn btn-secondary btn-sm"
            onClick={handleLogout}
            style={{ background: '#1e293b', color: '#e2e8f0', borderColor: '#334155', justifyContent: 'flex-start' }}
          >
            <LogOut size={14} /> Logout
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-title">
            <h2>{activeNav?.label}</h2>
            <p>{settings.tagline || 'Strength • Discipline • Transformation'}</p>
          </div>
          <div className="topbar-actions">
            <button className="btn btn-secondary" onClick={() => setPage('attendance')}>
              <CheckSquare size={16} /> Quick Check-In
            </button>
            <button className="btn btn-primary" onClick={() => openNewMember(null)}>
              <UserPlus size={16} /> New Admission
            </button>
          </div>
        </header>

        <main className="content">
          {page === 'dashboard' && (
            <Dashboard
              data={dashboard}
              onNavigate={setPage}
              onNewMember={() => openNewMember(null)}
              onOpenMember={(id) => setProfileMemberId(id)}
            />
          )}
          {page === 'qr' && (
            <QrCenter
              members={members}
              onOpenKiosk={() => setKioskMode(true)}
              onAttendanceMarked={triggerRefresh}
              notify={notify}
            />
          )}
          {page === 'members' && (
            <Members
              onNewMember={() => openNewMember(null)}
              onEditMember={(m) => openNewMember(m)}
              onOpenMember={(id) => setProfileMemberId(id)}
              refreshKey={refreshKey}
              notify={notify}
            />
          )}
          {page === 'attendance' && (
            <Attendance
              notify={notify}
              onOpenMember={(id) => setProfileMemberId(id)}
              onOpenKiosk={() => setKioskMode(true)}
            />
          )}
          {page === 'payments' && (
            <Payments
              members={members}
              onViewReceipt={(p) => setReceiptPayment(p)}
              notify={notify}
              refreshKey={refreshKey}
              onPaymentRecorded={triggerRefresh}
            />
          )}
          {page === 'enquiries' && (
            <EnquiriesPage
              plans={plans}
              notify={notify}
              onConvertToMember={(enq) => {
                const matchedPlan = plans.find((p) => p.name === enq.interested_plan);
                openNewMember({
                  name: enq.name,
                  phone: enq.phone,
                  preferred_shift: enq.preferred_shift,
                  plan_id: matchedPlan?.id
                });
              }}
            />
          )}
          {page === 'plans' && (
            <PlansTrainersPage plans={plans} trainers={trainers} onRefresh={triggerRefresh} notify={notify} />
          )}
          {page === 'settings' && (
            <ExpensesSettingsPage settings={settings} onSettingsSaved={triggerRefresh} notify={notify} />
          )}
        </main>
      </div>

      {showMemberModal && (
        <MemberModal
          plans={plans}
          trainers={trainers}
          initialData={memberModalData}
          onClose={() => setShowMemberModal(false)}
          onSaved={() => {
            setShowMemberModal(false);
            triggerRefresh();
          }}
          notify={notify}
        />
      )}

      {profileMemberId && (
        <MemberProfileModal
          memberId={profileMemberId}
          plans={plans}
          onClose={() => setProfileMemberId(null)}
          onUpdated={triggerRefresh}
          notify={notify}
        />
      )}

      {receiptPayment && (
        <ReceiptModal
          payment={receiptPayment}
          settings={settings}
          onClose={() => setReceiptPayment(null)}
        />
      )}

      {toast && (
        <div className={`toast ${toast.isError ? 'error' : ''}`}>
          {toast.msg}
        </div>
      )}
    </div>
  );
}
