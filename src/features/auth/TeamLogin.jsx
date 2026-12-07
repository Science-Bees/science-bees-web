import { useCallback, useState } from 'react';
import { Lock, AlertCircle } from 'lucide-react';
import { forgotPasswordTeam, loginTeam } from '../../entities/tutor/api/teamAuth.js';
import Logo from '../../shared/ui/Logo.jsx';
import HoneypotField from '../../shared/ui/HoneypotField.jsx';
import TurnstileWidget from '../../shared/ui/TurnstileWidget.jsx';

export default function TeamLogin({ onLoginSuccess, onBack, sessionError }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resetMode, setResetMode] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetSubmitting, setResetSubmitting] = useState(false);
  const [resetConfirmation, setResetConfirmation] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const handleTurnstileVerify = useCallback((token) => setTurnstileToken(token), []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);
    try {
      const honeypotValue =
        e.currentTarget.elements.namedItem('companyWebsite')?.value || '';
      const login = await loginTeam(email.trim(), password, {
        honeypotValue,
        turnstileToken,
      });
      if (!login?.user) {
        throw new Error('The API returned an invalid sign-in response.');
      }
      setPassword('');
      onLoginSuccess(login.user);
    } catch (loginError) {
      setError(loginError.message);
      setTurnstileToken('');
      setTurnstileResetKey((current) => current + 1);
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (event) => {
    event.preventDefault();
    if (resetSubmitting) return;
    setError('');
    setResetConfirmation('');
    setResetSubmitting(true);
    try {
      const response = await forgotPasswordTeam(resetEmail.trim());
      setEmail(resetEmail.trim());
      setPassword('');
      setResetMode(false);
      setResetConfirmation(response.message);
    } catch (resetError) {
      setError(resetError.message);
    } finally {
      setResetSubmitting(false);
    }
  };

  const showForgotPassword = () => {
    setError('');
    setResetConfirmation('');
    setResetEmail(email);
    setResetMode(true);
  };

  const showSignIn = () => {
    setError('');
    setResetMode(false);
  };

  return (
    <div className="portal-login-shell">
      <div className="portal-login-card">
        <div className="portal-login-brand">
          <Logo variant="team" size={56} />
          <h2>Team Verification</h2>
          <p>
            Sign in to access your Director or Tutor workspace
          </p>
          <p className="portal-demo-notice">Sign in with your Science Bees team password. Use the reset option if you need a new one.</p>
        </div>

        {resetConfirmation && (
          <div className="portal-form-message" role="status" aria-live="polite">
            {resetConfirmation}
          </div>
        )}
        {(error || sessionError) && (
          <div className="portal-error" role="alert">
            <AlertCircle size={16} />
            <span>{error || sessionError}</span>
          </div>
        )}

        {resetMode ? (
          <form onSubmit={handleForgotPassword} className="portal-login-form">
            <p className="portal-muted">
              Enter your team email. If an account exists, we will send a newly generated password.
            </p>
            <label className="form-field" htmlFor="reset-team-email">
              <span>Team email</span>
              <input
                id="reset-team-email"
                className="form-control"
                type="email"
                required
                maxLength={254}
                value={resetEmail}
                onChange={(event) => setResetEmail(event.target.value)}
                autoComplete="email"
              />
            </label>
            <button type="submit" className="btn btn-purple" disabled={resetSubmitting}>
              {resetSubmitting ? 'Generating & Sending...' : 'Email Me a New Password'}
            </button>
            <button type="button" onClick={showSignIn} className="btn portal-quiet-button">
              Back to Sign In
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="portal-login-form">
            <HoneypotField />
            <label className="form-field" htmlFor="team-email">
              <span>Team email</span>
              <input
                id="team-email"
                className="form-control"
                type="email"
                required
                maxLength={254}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. director@sciencebees.co.za"
                autoComplete="username"
              />
            </label>

            <label className="form-field" htmlFor="team-password">
              <span>Password</span>
              <input
                id="team-password"
                className="form-control"
                type="password"
                required
                maxLength={256}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
              />
            </label>

            <TurnstileWidget onVerify={handleTurnstileVerify} resetKey={turnstileResetKey} />
            <button type="submit" className="btn btn-purple" disabled={submitting}>
              <Lock size={16} /> {submitting ? 'Verifying...' : 'Sign in'}
            </button>
            <button type="button" onClick={showForgotPassword} className="btn portal-quiet-button">
              Forgot password?
            </button>
            <button type="button" onClick={onBack} className="btn portal-quiet-button">
              Back to Public Website
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
