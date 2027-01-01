import React from 'react';
import { BrowserRouter as Router, Routes, Route, Link, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from './hooks/useAuth';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { LiveTrackingPage } from './pages/LiveTrackingPage';
import { HaltManagementPage } from './pages/HaltManagementPage';
import AnalyticsPage from './pages/AnalyticsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { NotificationBell } from './components/NotificationBell';
import { Train, MapPin, AlertOctagon, BarChart3, Bell, LogOut, User as UserIcon, Activity } from 'lucide-react';

export const AppContent: React.FC = () => {
  const { token, role, name, logout, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  if (!token) {
    return <LoginPage onLoginSuccess={login} />;
  }

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const isStaff = role === 'control_room' || role === 'admin';
  const isAdmin = role === 'admin';

  // Hiding pages is only for convenience. The server checks the role on every request.
  const navItems = [
    { path: '/dashboard', label: 'Fleet Overview', icon: Train, color: 'text-emerald-400', activeBg: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' },
    { path: '/tracking', label: 'Live GIS Tracking', icon: MapPin, color: 'text-sky-400', activeBg: 'bg-sky-500/10 border-sky-500/30 text-sky-300' },
    { path: '/halts', label: 'Halt Management', icon: AlertOctagon, color: 'text-amber-400', activeBg: 'bg-amber-500/10 border-amber-500/30 text-amber-300' },
    { path: '/analytics', label: 'Analytics & Intelligence', icon: BarChart3, color: 'text-purple-400', activeBg: 'bg-purple-500/10 border-purple-500/30 text-purple-300' },
    { path: '/notifications', label: 'Notifications', icon: Bell, color: 'text-rose-400', activeBg: 'bg-rose-500/10 border-rose-500/30 text-rose-300' },
  ].filter((item) => (item.path !== '/halts' || isStaff) && (item.path !== '/analytics' || isAdmin));

  return (
    <div className="min-h-screen bg-obsidian-950 text-slate-100 flex flex-col font-sans selection:bg-sky-500/30 selection:text-sky-200">
      {/* Navigation Bar */}
      <header className="glass-panel border-b border-slate-800/80 sticky top-0 z-50 px-6 py-3 flex items-center justify-between shadow-2xl">
        <div className="flex items-center space-x-8">
          <Link to="/dashboard" className="flex items-center space-x-3 group">
            <div className="p-2 rounded-xl bg-gradient-to-br from-emerald-500/20 to-teal-500/10 border border-emerald-500/30 group-hover:border-emerald-400/50 shadow-glow-emerald transition-all duration-300">
              <Train className="w-5 h-5 text-emerald-400 group-hover:scale-110 transition-transform duration-300" />
            </div>
            <div className="flex flex-col">
              <span className="font-display font-extrabold text-xl tracking-tight text-white flex items-center gap-1.5">
                Freight<span className="text-emerald-400">Buddy</span>
                <span className="flex h-2 w-2 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
              </span>
              <span className="text-[10px] tracking-widest uppercase font-mono text-slate-400 -mt-0.5">Indian Railways Intelligence</span>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center space-x-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center space-x-2 px-3.5 py-2 rounded-xl text-xs font-semibold tracking-wide border transition-all duration-200 ${
                    isActive
                      ? `${item.activeBg} shadow-sm backdrop-blur-md`
                      : 'border-transparent text-slate-400 hover:text-slate-100 hover:bg-slate-800/40 hover:border-slate-700/50'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'scale-110' : item.color} transition-transform`} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center space-x-4">
          <NotificationBell token={token} />

          <div className="flex items-center space-x-2 text-xs font-mono bg-obsidian-900/90 px-3.5 py-1.5 rounded-xl border border-slate-700/60 shadow-inner max-w-xs">
            <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <UserIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="text-slate-200 font-medium truncate max-w-[150px] sm:max-w-[200px]" title={name || 'User'}>{name || 'User'}</span>
            <span className="text-[10px] uppercase font-extrabold px-2 py-0.5 rounded-md badge-neon-emerald shrink-0">
              {role}
            </span>
          </div>

          <button
            onClick={handleLogout}
            className="flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 hover:border-rose-500/30 border border-transparent rounded-xl transition duration-200"
            title="Log Out"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </header>

      {/* Main View Area */}
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/login" element={<LoginPage onLoginSuccess={login} />} />
          <Route path="/dashboard" element={<DashboardPage token={token} />} />
          <Route path="/tracking" element={<LiveTrackingPage token={token} canControl={isStaff} />} />
          <Route path="/halts" element={isStaff ? <HaltManagementPage token={token} /> : <Navigate to="/dashboard" replace />} />
          <Route path="/analytics" element={isAdmin ? <AnalyticsPage token={token} /> : <Navigate to="/dashboard" replace />} />
          <Route path="/notifications" element={<NotificationsPage token={token} canControl={isStaff} />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </main>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <Router>
      <AppContent />
    </Router>
  );
};

export default App;
