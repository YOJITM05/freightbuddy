import React, { Suspense, lazy, useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { Bell, BarChart3, CalendarClock, LogOut, Map as MapIcon, Moon, OctagonPause, Sun, TrainFront } from 'lucide-react';
import { useAuth } from './hooks/useAuth';
import { useAlerts } from './hooks/useAlerts';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { HaltManagementPage } from './pages/HaltManagementPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { Brand } from './ui/Brand';
import { Loading } from './ui/Band';
import { Glide } from './ui/motion';
import { Toasts } from './ui/toast';

// The map library and the reports load only when their page is opened.
const LiveTrackingPage = lazy(() => import('./pages/LiveTrackingPage'));
const ArrivalsPage = lazy(() => import('./pages/ArrivalsPage'));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage'));

const ROLES: Record<string, string> = { customer: 'Customer', control_room: 'Control room', admin: 'Admin' };

const ThemeButton: React.FC = () => {
  const [night, setNight] = useState(document.documentElement.dataset.theme === 'night');
  const change = () => {
    const next = !night;
    if (next) document.documentElement.dataset.theme = 'night';
    else delete document.documentElement.dataset.theme;
    try { localStorage.setItem('fb_theme', next ? 'night' : 'day'); } catch { /* private window: the choice lasts until the tab closes */ }
    setNight(next);
  };
  return <button type="button" className="iconbtn" onClick={change} aria-pressed={night} aria-label="Night colours" title={night ? 'Use day colours' : 'Use night colours'}>{night ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}</button>;
};

interface SessionProps { token: string; role: string | null; name: string | null; logout: () => void }

const Session: React.FC<SessionProps> = ({ token, role, name, logout }) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const alerts = useAlerts(token);

  const isStaff = role === 'control_room' || role === 'admin';
  const isAdmin = role === 'admin';

  // Hiding pages is only for convenience. The server checks the role on every request.
  const pages = [
    { path: '/dashboard', label: 'Trains', icon: TrainFront, show: true },
    { path: '/tracking', label: 'Map', icon: MapIcon, show: true },
    { path: '/arrivals', label: 'Arrivals', icon: CalendarClock, show: true },
    { path: '/halts', label: 'Stops', icon: OctagonPause, show: isStaff },
    { path: '/analytics', label: 'Reports', icon: BarChart3, show: isAdmin },
    { path: '/notifications', label: 'Alerts', icon: Bell, show: true },
  ].filter((p) => p.show);

  const here = pages.find((p) => p.path === pathname)?.label;
  useEffect(() => {
    document.title = here ? `${here} | FreightBuddy` : 'FreightBuddy';
    window.scrollTo(0, 0);
  }, [here]);

  const unread = alerts.data?.unread_count ?? 0;

  return (
    <div className="app">
      <a className="skip" href="#content">Skip to content</a>
      <header className="top">
        <div className="top__in">
          <Link to="/dashboard" className="top__home"><Brand /></Link>
          <nav className="nav" aria-label="Main">
            <Glide on={pathname} />
            {pages.map(({ path, label, icon: Icon }) => (
              <Link key={path} to={path} data-on={path === pathname} aria-current={path === pathname ? 'page' : undefined}>
                <span className="nav__icon"><Icon aria-hidden="true" />{path === '/notifications' && unread > 0 && <span className="nav__n" key={unread}>{unread > 9 ? '9+' : unread}<span className="sr"> unread</span></span>}</span>
                <span>{label}</span>
              </Link>
            ))}
          </nav>
          <div className="who">
            <span className="who__name"><b>{name || 'User'}</b>{ROLES[role ?? ''] ?? role}</span>
            <ThemeButton />
            <button type="button" className="iconbtn" onClick={() => { logout(); navigate('/login'); }} aria-label="Sign out" title="Sign out"><LogOut aria-hidden="true" /></button>
          </div>
        </div>
      </header>

      <main id="content" key={pathname} tabIndex={-1}>
        <Suspense fallback={<Loading text="Opening the page" />}>
          <Routes>
            <Route path="/dashboard" element={<DashboardPage token={token} canControl={isStaff} />} />
            <Route path="/tracking" element={<LiveTrackingPage token={token} canControl={isStaff} />} />
            <Route path="/arrivals" element={<ArrivalsPage />} />
            <Route path="/halts" element={isStaff ? <HaltManagementPage token={token} /> : <Navigate to="/dashboard" replace />} />
            <Route path="/analytics" element={isAdmin ? <AnalyticsPage token={token} /> : <Navigate to="/dashboard" replace />} />
            <Route path="/notifications" element={<NotificationsPage token={token} canControl={isStaff} {...alerts} />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </Suspense>
      </main>
      <Toasts />
    </div>
  );
};

export const AppContent: React.FC = () => {
  const { token, role, name, logout, login } = useAuth();
  if (!token) return <LoginPage onLoginSuccess={login} />;
  return <Session token={token} role={role} name={name} logout={logout} />;
};

export const App: React.FC = () => (
  <Router>
    <AppContent />
  </Router>
);

export default App;
