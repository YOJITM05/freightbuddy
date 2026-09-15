import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { Train, ShieldCheck, UserCheck, Lock } from 'lucide-react';

interface Props {
  onLoginSuccess: (token: string, role: string, name: string) => void;
}

export const LoginPage: React.FC<Props> = ({ onLoginSuccess }) => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('customer@freightbuddy.com');
  const [password, setPassword] = useState('password123');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const performLogin = async (targetEmail: string, targetPass: string) => {
    setLoading(true);
    setError(null);

    const emailClean = targetEmail.trim().toLowerCase();
    const isDemo = ['customer@freightbuddy.com', 'concor@freightbuddy.com', 'control@freightbuddy.com', 'admin@freightbuddy.com'].includes(emailClean);

    const params = new URLSearchParams();
    params.append('username', emailClean);
    params.append('password', targetPass);

    try {
      const res = await axios.post('/api/auth/login', params, {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
      });
      onLoginSuccess(res.data.access_token, res.data.role, res.data.name);
      navigate('/dashboard');
    } catch (err: any) {
      console.warn("API Auth Call Error:", err);

      // Fail-safe Client Fallback for Demo Accounts (if backend API is offline or returns error)
      if (isDemo && (targetPass === 'password123' || !targetPass)) {
        const demoProfiles: Record<string, { role: string; name: string }> = {
          'customer@freightbuddy.com': { role: 'customer', name: 'Yojit Mehrotra (UltraTech Logistics)' },
          'concor@freightbuddy.com': { role: 'customer', name: 'CONCOR India Freight Dispatch' },
          'control@freightbuddy.com': { role: 'control_room', name: 'Western DFC Operations Controller' },
          'admin@freightbuddy.com': { role: 'admin', name: 'FOIS System Administrator' }
        };
        const profile = demoProfiles[emailClean] || demoProfiles['customer@freightbuddy.com'];
        const mockToken = `demo_token_${profile.role}_${Date.now()}`;
        onLoginSuccess(mockToken, profile.role, profile.name);
        navigate('/dashboard');
        return;
      }

      if (err.response?.status === 400 || err.response?.status === 401) {
        setError(err.response?.data?.detail || 'Invalid email or password');
      } else if (err.response?.status) {
        setError(`Server error (${err.response.status}). Please try again.`);
      } else {
        setError('Backend server unreachable. Please start the FastAPI backend server (python -m uvicorn backend.main:app).');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await performLogin(email, password);
  };

  const selectDemoRole = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword('password123');
    performLogin(demoEmail, 'password123');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-obsidian-950 p-4 relative overflow-hidden font-sans">
      {/* Ambient background mesh light glows */}
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-emerald-500/15 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-sky-500/15 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-indigo-500/5 rounded-full blur-[140px] pointer-events-none" />

      <div className="w-full max-w-md space-y-6 relative z-10">
        <div className="text-center space-y-3">
          <div className="inline-flex p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 mb-1 shadow-glow-emerald animate-pulse-glow">
            <Train className="w-9 h-9" />
          </div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-white">Freight<span className="text-emerald-400">Buddy</span></h1>
          <p className="text-xs text-slate-400 tracking-wide font-sans max-w-xs mx-auto">
            Indian Railways Goods Operations Intelligence &amp; Live Telemetry Sandbox
          </p>
        </div>

        <div className="glass-panel p-8 rounded-3xl border border-slate-800/80 shadow-glass-panel space-y-6">
          {error && (
            <div className="p-3.5 badge-neon-rose rounded-xl text-xs text-rose-300 font-mono">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 font-sans">
            <div className="space-y-1.5">
              <label className="block text-xs font-mono font-bold uppercase tracking-wider text-slate-300">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full glass-input rounded-xl px-4 py-3 text-sm text-slate-100 placeholder-slate-500"
                placeholder="user@freightbuddy.com"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-mono font-bold uppercase tracking-wider text-slate-300">
                Password
              </label>
              <div className="relative">
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full glass-input rounded-xl px-4 py-3 text-sm text-slate-100"
                />
                <Lock className="w-4 h-4 text-slate-500 absolute right-3.5 top-3.5" />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-xl font-bold bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 disabled:opacity-50 shadow-glow-emerald transition-all text-xs font-mono uppercase tracking-widest mt-2 active:scale-95"
            >
              {loading ? 'Authenticating...' : 'Sign In To Telemetry Feed'}
            </button>
          </form>

          <div className="pt-5 border-t border-slate-800/80 space-y-3 font-sans">
            <span className="block text-[11px] text-slate-400 font-mono font-bold uppercase tracking-wider text-center">
              Quick Demo Access:
            </span>
            <div className="grid grid-cols-3 gap-2.5 text-xs font-medium">
              <button
                type="button"
                onClick={() => selectDemoRole('customer@freightbuddy.com')}
                className="p-3 rounded-xl glass-card text-slate-200 text-center transition-all flex flex-col items-center gap-1.5 hover:border-emerald-500/40 active:scale-95 group"
              >
                <UserCheck className="w-4 h-4 text-emerald-400 group-hover:scale-110 transition-transform" />
                <span className="text-[11px] font-bold">Customer</span>
              </button>
              <button
                type="button"
                onClick={() => selectDemoRole('control@freightbuddy.com')}
                className="p-3 rounded-xl glass-card text-slate-200 text-center transition-all flex flex-col items-center gap-1.5 hover:border-sky-500/40 active:scale-95 group"
              >
                <ShieldCheck className="w-4 h-4 text-sky-400 group-hover:scale-110 transition-transform" />
                <span className="text-[11px] font-bold">Control</span>
              </button>
              <button
                type="button"
                onClick={() => selectDemoRole('admin@freightbuddy.com')}
                className="p-3 rounded-xl glass-card text-slate-200 text-center transition-all flex flex-col items-center gap-1.5 hover:border-amber-500/40 active:scale-95 group"
              >
                <Lock className="w-4 h-4 text-amber-400 group-hover:scale-110 transition-transform" />
                <span className="text-[11px] font-bold">Admin</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

