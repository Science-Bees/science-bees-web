import { formatTeamAccountName } from '@entities/team-account';
import { Card } from '@shared/ui';
import {
  MarketingSummaryPage,
  OperationsDashboardPage,
  TutorSessionDeliveryPage,
  WelfarePulsePage,
  WorkflowExperimentsPage,
} from './TeamPortalWorkflowPages.jsx';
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

  if (
    ['operations', 'supa_admin'].includes(currentUser?.portalScope) &&
    ['Dashboard', 'Session-delivery logs'].includes(pageTitle)
  ) {
    return <OperationsDashboardPage />;
  }
  if (currentUser?.portalScope === 'tutor' && pageTitle === 'My Sessions') {
    return <TutorSessionDeliveryPage currentUser={currentUser} />;
  }
  if (currentUser?.portalScope === 'marketing') {
    return <MarketingSummaryPage />;
  }
  if (currentUser?.role === 'wellness_welfare') {
    return <WelfarePulsePage currentUser={currentUser} />;
  }
  if (
    currentUser?.portalScope === 'supa_admin' &&
    pageTitle === 'Workflow experiments'
  ) {
    return <WorkflowExperimentsPage />;
  }

  return (
    <section className={styles.workspace} aria-labelledby="team-workspace-title">
      <header>
        <p className={styles.kicker}>{portalLabel} Portal</p>
        <h2 id="team-workspace-title">{pageTitle}</h2>
      </header>
      <Card as="article" className={styles.card} title={`Welcome, ${formatTeamAccountName(currentUser) || 'Team member'}`}>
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
      </Card>
    </section>
  );
}
