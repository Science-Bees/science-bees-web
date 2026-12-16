import { formatTeamAccountName } from '@entities/team-account';
import styles from './TeamPortalWorkspace.module.css';

const PORTAL_LABELS = {
  tutor: 'Tutor',
  academics: 'Academic',
  operations: 'Operations',
  finance: 'Finance',
  marketing: 'Marketing',
  wellness: 'Wellness',
  supa_admin: 'Supa Admin',
  supporting_role: 'Supporting Role',
};

export default function TeamPortalWorkspace({ currentUser, pageTitle }) {
  const portalLabel = PORTAL_LABELS[currentUser?.portalScope] || 'Team';

  return (
    <section className={styles.workspace} aria-labelledby="team-workspace-title">
      <p className={styles.kicker}>{portalLabel} Portal</p>
      <h2 id="team-workspace-title">{pageTitle}</h2>
      <div className={styles.card}>
        <h3>Welcome, {formatTeamAccountName(currentUser) || 'Team member'}</h3>
        <p>
          {currentUser?.username
            ? <>You are signed in to the {portalLabel.toLowerCase()} portal as <strong>{currentUser.username}</strong>.</>
            : <>You are signed in to the {portalLabel.toLowerCase()} portal using your email address.</>}
        </p>
        <p className={styles.contact}>
          Contact and notification email: {currentUser?.email}
        </p>
        {currentUser?.role === 'supporting_role' && currentUser.department && (
          <p>Assigned department: <strong>{currentUser.department}</strong></p>
        )}
      </div>
    </section>
  );
}
