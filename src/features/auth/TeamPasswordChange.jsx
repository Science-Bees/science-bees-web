import { useState } from 'react';
import { AlertCircle, Lock } from 'lucide-react';
import { changeTeamPassword } from '@entities/team-account';
import styles from './TeamPasswordChange.module.css';

export default function TeamPasswordChange({ onPasswordChanged }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    if (newPassword !== confirmPassword) {
      setError('The new passwords do not match.');
      return;
    }
    if (newPassword === currentPassword) {
      setError('Choose a new password different from your temporary password.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await changeTeamPassword(currentPassword, newPassword);
      onPasswordChanged();
    } catch (changeError) {
      setError(changeError.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className={styles.shell}>
      <section className={styles.card}>
        <div className={styles.brand}>
          <h1>Change your temporary password</h1>
          <p>Choose a new password with at least 10 characters to continue.</p>
        </div>
        {error && (
          <div className={styles.error} role="alert">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}
        <form onSubmit={handleSubmit} className={styles.form}>
          <label className={styles.field} htmlFor="current-team-password">
            <span>Current temporary password</span>
            <input
              id="current-team-password"
              type="password"
              autoComplete="current-password"
              required
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
            />
          </label>
          <label className={styles.field} htmlFor="new-team-password">
            <span>New password</span>
            <input
              id="new-team-password"
              type="password"
              autoComplete="new-password"
              minLength={10}
              maxLength={256}
              required
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
            />
          </label>
          <label className={styles.field} htmlFor="confirm-team-password">
            <span>Confirm new password</span>
            <input
              id="confirm-team-password"
              type="password"
              autoComplete="new-password"
              minLength={10}
              maxLength={256}
              required
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
            />
          </label>
          <button type="submit" className={styles.primary} disabled={submitting}>
            <Lock size={16} />
            {submitting ? 'Saving...' : 'Save new password'}
          </button>
        </form>
      </section>
    </main>
  );
}
