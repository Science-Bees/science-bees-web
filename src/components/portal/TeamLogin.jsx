import { useState } from 'react';
import { Lock, AlertCircle } from 'lucide-react';
import { TEAM_ACCOUNTS } from '../../data/subjects';
import Logo from '../common/Logo';

export default function TeamLogin({ onLoginSuccess, onBack }) {
  const [email, setEmail] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    const matchedUser = TEAM_ACCOUNTS.find(
      (acc) => acc.email.toLowerCase() === email.trim().toLowerCase() && acc.pin === pin.trim()
    );

    if (!matchedUser) {
      setError('Invalid team email or PIN. Please try again.');
      return;
    }

    onLoginSuccess(matchedUser);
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
          <p className="portal-demo-notice">
            Demo access only. Sign-in and changes are held in memory and reset when this page refreshes.
          </p>
        </div>

        {error && (
          <div className="portal-error" role="alert">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="portal-login-form">
          <label className="form-field" htmlFor="team-email">
            <span>Team email</span>
            <input
              id="team-email"
              className="form-control"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. director@sciencebees.co.za"
            />
          </label>

          <label className="form-field" htmlFor="team-pin">
            <span>Access PIN</span>
            <input
              id="team-pin"
              className="form-control"
              type="password"
              required
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="••••"
            />
          </label>

          <button type="submit" className="btn btn-purple">
            <Lock size={16} /> Verify & Enter
          </button>

          <button
            type="button"
            onClick={onBack}
            className="btn portal-quiet-button"
          >
            Back to Public Website
          </button>
        </form>
      </div>
    </div>
  );
}
