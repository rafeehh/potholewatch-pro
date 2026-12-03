import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { isConfigured } from '../config';
import { useSession } from '../lib/session';

export default function Login() {
  const { requestCode, verifyCode } = useSession();
  const navigate = useNavigate();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function sendCode(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await requestCode(email.trim(), name.trim());
      setStep('code');
      setNotice(`We emailed a 6-digit code to ${email.trim()}. It expires in 10 minutes.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send the code.');
    } finally {
      setBusy(false);
    }
  }

  async function checkCode(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const user = await verifyCode(email.trim(), code.trim());
      navigate(user.isAdmin ? '/admin' : '/report', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That code did not work.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-wrap">
      <section className="auth-card">
        <div className="page-kicker">Email verification</div>
        <h1 className="page-title">Sign in to report</h1>
        <p className="page-sub">
          One working email per person: we send a 6-digit code, and only that code creates a session. It keeps throwaway and
          scam accounts out of the register, and lets you remove your own report later.
        </p>

        {!isConfigured() && (
          <div className="form-error">
            The backend is not connected. Follow SETUP.md to deploy the Apps Script endpoint, then add its URL to <code>.env</code>.
          </div>
        )}

        {step === 'email' ? (
          <form onSubmit={sendCode} className="stack" style={{ marginTop: 18 }}>
            <div className="field">
              <label htmlFor="login-name">Your name</label>
              <input
                id="login-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Anjali Menon"
                autoComplete="name"
                required
                minLength={2}
              />
            </div>
            <div className="field">
              <label htmlFor="login-email">
                Email address <span>*</span>
              </label>
              <input
                id="login-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
              <span className="hint">Kerala residents only. The email is never shown publicly.</span>
            </div>
            <button className="btn primary" type="submit" disabled={busy || !isConfigured()}>
              {busy ? 'Sending code…' : 'Email me a code'}
            </button>
          </form>
        ) : (
          <form onSubmit={checkCode} className="stack" style={{ marginTop: 18 }}>
            <div className="field">
              <label htmlFor="login-code">
                6-digit code <span>*</span>
              </label>
              <input
                id="login-code"
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                className="code-input"
              />
              <span className="hint">Check spam if it has not arrived in a minute.</span>
            </div>
            <div className="actions">
              <button className="btn primary" type="submit" disabled={busy || code.length !== 6}>
                {busy ? 'Checking…' : 'Verify and continue'}
              </button>
              <button className="btn ghost" type="button" onClick={() => setStep('email')} disabled={busy}>
                Use a different email
              </button>
            </div>
          </form>
        )}

        {notice && <div className="note" style={{ marginTop: 14 }}>{notice}</div>}
        {error && <div className="form-error">{error}</div>}

        <p className="hint" style={{ marginTop: 16 }}>
          By signing in you agree to report only real hazards in Kerala. Fake, AI-generated or duplicate photos are rejected by the
          AI check and removed by moderators. <Link to="/">Back to the feed</Link>
        </p>
      </section>
    </div>
  );
}
