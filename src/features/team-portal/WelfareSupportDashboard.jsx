import { useQuery } from '@tanstack/react-query';
import { getWelfareSupportMoraleSummary } from '@entities/support';
import {
  Alert,
  Card,
  DashboardGridItem,
  DashboardPendingState,
  DashboardShell,
  DataTable,
  KpiRow,
  StatusBadge,
} from '@shared/ui';
import styles from './WelfareSupportDashboard.module.css';

const STIPEND_CHECKS = [
  { id: 'eligibility', item: 'Data / airtime eligibility status' },
  { id: 'dispatch', item: 'Data / airtime dispatch status' },
].map((check) => ({ ...check, status: 'Pending' }));

function isWelfareSupportUser(currentUser) {
  const department = currentUser?.department?.trim().toLowerCase();
  return currentUser?.role === 'supporting_role' &&
    ['social and welfare', 'social & welfare', 'wellness & welfare'].includes(department);
}

function PendingStatus() {
  return <StatusBadge status="warning">Pending</StatusBadge>;
}

export default function WelfareSupportDashboard({ currentUser }) {
  const isAuthorized = isWelfareSupportUser(currentUser);
  const morale = useQuery({
    queryKey: ['support-dashboard-summary', 'social-welfare-morale'],
    queryFn: ({ signal }) => getWelfareSupportMoraleSummary(signal),
    enabled: isAuthorized,
    retry: false,
  });

  if (!isAuthorized) {
    return (
      <Alert tone="danger" title="Welfare support dashboard access denied" role="alert">
        This logistics dashboard is limited to supporting_role accounts assigned to Social and Welfare.
      </Alert>
    );
  }

  const moraleSuppressed = morale.data?.suppressed === true ||
    morale.data?.isSuppressed === true;
  const hasMoraleBuckets = [
    morale.data?.highPulseSubmissions,
    morale.data?.steadyPulseSubmissions,
    morale.data?.needsCheckInPulseSubmissions,
  ].every(Number.isInteger);

  return (
    <DashboardShell
      currentUser={currentUser}
      roleLabel="Head of Social & Welfare Support"
      title="Tutor Welfare Coordinator Dashboard"
      titleId="welfare-support-dashboard-title"
      description="Coordinate tutor well-being logistics and reminders without accessing confidential pulse reports or grievance handling."
    >
      <DashboardGridItem span={12}>
        <KpiRow
          items={[
            {
              id: 'checkins-due',
              label: 'Tutor Check-Ins Due This Week',
              value: 'Pending',
              delta: 'No Social & Welfare support-scoped check-in schedule endpoint exists.',
              status: 'warning',
            },
            {
              id: 'checkins-overdue',
              label: 'Overdue Check-Ins',
              value: 'Pending',
              delta: 'Due and completion states are not available to supporting_role.',
              status: 'warning',
            },
            {
              id: 'stipends-pending',
              label: 'Welfare Stipends Pending Dispatch',
              value: 'Pending',
              delta: 'No authorized stipend logistics status feed is available; no amounts or bank data are loaded.',
              status: 'warning',
            },
            {
              id: 'support-tasks',
              label: 'Open Non-Confidential Support Tasks',
              value: 'Pending',
              delta: 'No non-confidential welfare support-task endpoint is available.',
              status: 'warning',
            },
          ]}
        />
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <Card
          as="section"
          title="Check-in schedule & reminder queue"
          subtitle="Would show tutor display name, due date, and status only"
        >
          <DashboardPendingState
            title="Check-in scheduling data is not available"
            description="No supporting_role-scoped check-in schedule or reminder endpoint exists. Tutor names, dates, and statuses are not guessed; personal, health, and grievance notes are excluded."
          />
        </Card>
      </DashboardGridItem>

      <DashboardGridItem span={6}>
        <Card
          as="section"
          title="Stipend logistics checklist"
          subtitle="Status-only checklist; no amounts, bank details, or tutor identifiers"
        >
          <DataTable
            label="Aggregate welfare stipend logistics status"
            columns={[
              { key: 'item', header: 'Logistics check' },
              {
                key: 'status',
                header: 'Status',
                render: () => <PendingStatus />,
              },
            ]}
            rows={STIPEND_CHECKS}
            rowKey="id"
          />
          <p className={styles.statusNote}>
            Pending means no authorized status has been returned; it does not assert eligibility or dispatch state.
          </p>
        </Card>
      </DashboardGridItem>

      <DashboardGridItem span={6}>
        <Card
          as="section"
          title="General morale pulse summary"
          subtitle="Aggregated and anonymized buckets only"
        >
          {morale.isError ? (
            <DashboardPendingState
              title="Privacy-safe morale aggregation is unavailable"
              description={morale.error.message}
            />
          ) : morale.isPending ? (
            <DashboardPendingState
              title="Loading privacy-safe morale summary"
              description="Only aggregate pulse buckets are requested; confidential notes and tutor-level records are never returned."
            />
          ) : moraleSuppressed ? (
            <Alert tone="info" role="status" title="Morale summary suppressed for privacy">
              The 30-day cohort is below the minimum size of five tutors. No cohort or bucket counts are displayed.
            </Alert>
          ) : !hasMoraleBuckets ? (
            <DashboardPendingState
              title="Morale bucket counts are unavailable"
              description="The API did not return a complete, privacy-safe aggregate. No zero values are substituted."
            />
          ) : (
            <DataTable
              label="Anonymized 30-day tutor morale pulse submission counts"
              columns={[
                { key: 'bucket', header: 'Bucket' },
                { key: 'count', header: 'Pulse submissions', numeric: true },
              ]}
              rows={[
                { bucket: 'High', count: morale.data.highPulseSubmissions },
                { bucket: 'Steady', count: morale.data.steadyPulseSubmissions },
                { bucket: 'Needs Check-In', count: morale.data.needsCheckInPulseSubmissions },
              ]}
              rowKey="bucket"
            />
          )}
        </Card>
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <Card
          as="section"
          title="Backend access gaps"
          subtitle="Only the privacy-suppressed aggregate endpoint is live."
        >
          <ul className={styles.gapList}>
            <li>
              A check-in schedule and reminder-status table is not present; migration approval is needed before adding those logistics reads.
            </li>
            <li>
              Stipend eligibility/dispatch state is not represented by a support-safe source; migration approval is needed.
            </li>
            <li>
              <code>GET /api/support/social-welfare/morale-summary</code> — aggregate 30-day pulse-submission buckets, suppressed when fewer than five tutors contribute; no notes or tutor-level rows.
            </li>
            <li>
              <code>GET /api/welfare-support/tasks</code> — non-confidential task category, due date, and status only.
            </li>
          </ul>
          <p className={styles.gapNote}>
            Each proposed endpoint should enforce supporting_role and the Social and Welfare department server-side. Confidential pulse and grievance data must remain exclusive to wellness_welfare.
          </p>
        </Card>
      </DashboardGridItem>
    </DashboardShell>
  );
}
