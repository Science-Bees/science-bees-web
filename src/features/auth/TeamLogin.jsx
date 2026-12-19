import { useCallback, useState } from 'react';
import { Lock, AlertCircle } from 'lucide-react';
import {
  forgotPasswordTeam,
  formatTeamAccountName,
  loginTeam,
} from '@entities/team-account';
import { HoneypotField, Logo, TurnstileWidget } from '@shared/ui';
import styles from './TeamLogin.module.css';

export default function TeamLogin({ onLoginSuccess, onBack, sessionError }) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resetMode, setResetMode] = useState(false);
  const [resetUsername, setResetUsername] = useState('');
  const [resetSubmitting, setResetSubmitting] = useState(false);
  const [resetConfirmation, setResetConfirmation] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const handleTurnstileVerify = useCallback((token) => setTurnstileToken(token), []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    if (import.meta.env.PROD && !import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim()) {
      setError('Sign-in verification is not configured. Please contact the administrator.');
      return;
    }
    if (import.meta.env.PROD && !turnstileToken) {
      setError('Complete the sign-in verification before continuing.');
      return;
    }
    setSubmitting(true);
    try {
      const honeypotValue =
        e.currentTarget.elements.namedItem('sb_contact_check')?.value || '';
      const login = await loginTeam(identifier.trim(), password, {
        honeypotValue,
        turnstileToken,
      });
      const signedInUser = login?.user
        ? {
            ...login.user,
            name: formatTeamAccountName(login.user),
          }
        : login
          ? {
              id: login.accountId,
              name: formatTeamAccountName(login),
              firstName: login.firstName,
              surname: login.surname,
              honorificTitle: login.honorificTitle,
              username: login.username,
              email: login.email,
              role: login.role,
              portalScope: login.portalScope,
              mustChangePassword: login.mustChangePassword,
              department: login.department,
            }
          : null;
      if (!signedInUser) {
        throw new Error('The API returned an invalid sign-in response.');
      }
      setPassword('');
      onLoginSuccess(signedInUser);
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
      const response = await forgotPasswordTeam(resetUsername.trim());
      setIdentifier(resetUsername.trim());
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
    setResetUsername(identifier);
    setResetMode(true);
  };

  const showSignIn = () => {
    setError('');
    setResetMode(false);
  };

  return (
    <div className={styles.shell}>
      <div className={styles.card}>
        <div className={styles.brand}>
          <Logo variant="team" size={56} />
          <h2>Team Verification</h2>
          <p>
            Sign in to access your team workspace
          </p>
          <p className="portal-demo-notice">Sign in with your Science Bees team password. Use the reset option if you need a new one.</p>
        </div>

        {resetConfirmation && (
          <div className={styles.confirmation} role="status" aria-live="polite">
            {resetConfirmation}
          </div>
        )}
        {(error || sessionError) && (
          <div className={styles.error} role="alert">
            <AlertCircle size={16} />
            <span>{error || sessionError}</span>
          </div>
        )}

        {resetMode ? (
          <form onSubmit={handleForgotPassword} className={styles.form}>
            <p>
              Enter the username for the account you want to recover. The temporary password will be sent to that account's contact email.
            </p>
            <label className={styles.field} htmlFor="reset-team-username">
              <span>Username</span>
              <input
                id="reset-team-username"
                type="text"
                required
                maxLength={128}
                value={resetUsername}
                onChange={(event) => setResetUsername(event.target.value)}
                autoComplete="username"
              />
            </label>
            <button type="submit" className={styles.primary} disabled={resetSubmitting}>
              {resetSubmitting ? 'Generating & Sending...' : 'Email Me a New Password'}
            </button>
            <button type="button" onClick={showSignIn} className={styles.secondary}>
              Back to Sign In
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className={styles.form}>
            <HoneypotField />
            <label className={styles.field} htmlFor="team-identifier">
              <span>Staff username or account email</span>
              <input
                id="team-identifier"
                type="text"
                required
                maxLength={254}
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Enter your staff username or account email"
                autoComplete="username"
              />
            </label>

            <label className={styles.field} htmlFor="team-password">
              <span>Password</span>
              <input
                id="team-password"
                className=""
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
            <button type="submit" className={styles.primary} disabled={submitting}>
              <Lock size={16} /> {submitting ? 'Verifying...' : 'Sign in'}
            </button>
            <button type="button" onClick={showForgotPassword} className={styles.secondary}>
              Forgot password?
            </button>
            <button type="button" onClick={onBack} className={styles.secondary}>
              Back to Public Website
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
