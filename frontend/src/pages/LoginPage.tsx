import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { spot } from '../ui/motion';
import { TrainArt } from '../ui/TrainArt';
import { Hills } from '../ui/Hills';
import { Brand } from '../ui/Brand';

// Local development only. Online, the test passwords are private and must be typed in.
const LOCAL_PASSWORD = import.meta.env.DEV ? 'password123' : '';

const ACCOUNTS = [
  { email: 'customer@freightbuddy.com', label: 'Customer', note: 'Your own trains' },
  { email: 'control@freightbuddy.com', label: 'Control room', note: 'Log and clear stops' },
  { email: 'admin@freightbuddy.com', label: 'Admin', note: 'Everything, with reports' },
];

interface Props {
  onLoginSuccess: (token: string, role: string, name: string) => void;
}

export const LoginPage: React.FC<Props> = ({ onLoginSuccess }) => {
  const navigate = useNavigate();
  const [email, setEmail] = useState(ACCOUNTS[0].email);
  const [password, setPassword] = useState(LOCAL_PASSWORD);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    document.title = 'Sign in to FreightBuddy';
  }, []);

  const performLogin = async (targetEmail: string, targetPass: string) => {
    setLoading(true);
    setError(null);

    const params = new URLSearchParams();
    params.append('username', targetEmail.trim().toLowerCase());
    params.append('password', targetPass);

    try {
      const res = await axios.post('/api/auth/login', params, {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
      });
      onLoginSuccess(res.data.access_token, res.data.role, res.data.name);
      navigate('/dashboard');
    } catch (err: any) {
      console.warn('Login failed:', err);
      if (err.response?.status === 400 || err.response?.status === 401) {
        setError('That email and password do not match. Check both and try again.');
      } else if (err.response?.status) {
        setError(`The server had a problem (${err.response.status}). Try again in a minute.`);
      } else {
        setError('The server did not answer. Check your connection, then try again.');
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
    setPassword(LOCAL_PASSWORD);
    setError(null);
    if (LOCAL_PASSWORD) performLogin(demoEmail, LOCAL_PASSWORD);
    else document.getElementById('password')?.focus();
  };

  return (
    <div className="gate" onPointerMove={spot}>
      <header className="gate__top"><Brand /></header>
      <main className="gate__main">
        <div className="gate__copy">
          <h1>Know when your goods train will arrive</h1>
          <p>Follow each train on the Western and Eastern freight corridors. See where it is, why it stopped, and the time it is now expected.</p>
        </div>

        <section className="gate__card" aria-labelledby="signin">
          <h2 id="signin">Sign in</h2>
          {error && <p className="gate__error" role="alert">{error}</p>}
          <form onSubmit={handleSubmit}>
            <label htmlFor="email">Email</label>
            <input id="email" type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
            <label htmlFor="password">Password</label>
            <input id="password" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="submit" className="btn btn--amber" disabled={loading} aria-busy={loading}>{loading ? 'Signing in' : 'Sign in'}</button>
          </form>
          <fieldset className="gate__roles">
            <legend>{LOCAL_PASSWORD ? 'Open a demo account' : 'Pick an account, then type its password'}</legend>
            {ACCOUNTS.map((a) => (
              <button key={a.email} type="button" aria-pressed={email === a.email} disabled={loading} onClick={() => selectDemoRole(a.email)}>
                <b>{a.label}</b><span>{a.note}</span>
              </button>
            ))}
          </fieldset>
        </section>
      </main>

      <div className={`scene${paused ? ' is-paused' : ''}`}>
        <Hills />
        <div className="scene__poles" aria-hidden="true" />
        <div className="scene__run" aria-hidden="true">
          <TrainArt kinds={['coal', 'coal', 'tank', 'tank', 'covered', 'covered', 'hopper', 'truck', 'container', 'container']} moving={!paused} />
        </div>
        <div className="scene__track" aria-hidden="true" />
        <div className="scene__foot">
          <span>The trains shown here are sample data.</span>
          <button type="button" aria-pressed={paused} onClick={() => setPaused(!paused)}>{paused ? 'Move train' : 'Pause train'}</button>
        </div>
      </div>
    </div>
  );
};
