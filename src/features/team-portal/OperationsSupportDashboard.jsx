import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  getOperationsMissingSessionChasePage,
  getOperationsRenewalFollowUps,
  getOperationsSupportSummary,
} from '@entities/support';
import {
  Alert,
  Card,
  ChecklistPanel,
  Button,
  DashboardGridItem,
  DashboardShell,
  DataTable,
  EmptyState,
  KpiRow,
  StatusBadge,
} from '@shared/ui';
import styles from './OperationsSupportDashboard.module.css';

const CHASE_PAGE_SIZE = 25;

function isOperationsSupportUser(currentUser) {
  return currentUser?.role === 'supporting_role' &&
    currentUser?.department?.trim().toLowerCase() === 'operations';
}

function getSastRange() {
  const dateParts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Johannesburg',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date()).reduce((parts, item) => {
    parts[item.type] = item.value;
    return parts;
  }, {});
  const toDateSast = `${dateParts.year}-${dateParts.month}-${dateParts.day}`;
  const from = new Date(`${toDateSast}T00:00:00Z`);
  from.setUTCDate(from.getUTCDate() - 29);
  return {
    fromDateSast: from.toISOString().slice(0, 10),
    toDateSast,
  };
}

function formatSastDateTime(value) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return 'Date unavailable';
  return new Intl.DateTimeFormat('en-ZA', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Africa/Johannesburg',
  }).format(date);
}

export default function OperationsSupportDashboard({ currentUser }) {
  const isAuthorized = isOperationsSupportUser(currentUser);
  const [missingSessionPage, setMissingSessionPage] = useState(1);
  const complianceRange = getSastRange();
  const summary = useQuery({
    queryKey: ['support-dashboard-summary', 'operations'],
    queryFn: ({ signal }) => getOperationsSupportSummary(signal),
    enabled: isAuthorized,
    retry: false,
  });
  const missingSessions = useQuery({
    queryKey: [
      'support-dashboard-missing-sessions',
      'operations',
      complianceRange.fromDateSast,
      complianceRange.toDateSast,
      missingSessionPage,
    ],
    queryFn: ({ signal }) => getOperationsMissingSessionChasePage({
      ...complianceRange,
      page: missingSessionPage,
      pageSize: CHASE_PAGE_SIZE,
      signal,
    }),
    enabled: isAuthorized,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const renewalFollowUps = useQuery({
    queryKey: ['support-dashboard-renewals', 'operations'],
    queryFn: ({ signal }) => getOperationsRenewalFollowUps({ signal }),
    enabled: isAuthorized,
    refetchOnWindowFocus: false,
    retry: false,
  });

  const compliance = summary.data;
  const complianceValue = summary.error
    ? 'Unavailable'
    : summary.isPending
      ? 'Loading'
      : compliance?.expectedSessionsCount === 0
        ? 'No sessions scheduled yet'
        : compliance?.slaCompliancePct == null
          ? 'No SLA deadlines elapsed yet'
          : `${compliance.slaCompliancePct}%`;
  const missingColumns = [
    { key: 'offeringName', header: 'Offering' },
    { key: 'tutorDisplayName', header: 'Tutor' },
    {
      key: 'scheduledStartSast',
      header: 'Scheduled start (SAST)',
      render: (value) => formatSastDateTime(value),
    },
    {
      key: 'hoursOverdue',
      header: 'Hours past 24h grace',
      numeric: true,
      render: (value) => Number(value).toFixed(1),
    },
    {
      key: 'reminderSent',
      header: 'Reminder',
      render: (sent) => (
        <StatusBadge status={sent ? 'success' : 'warning'}>
          {sent ? 'Sent' : 'Not sent'}
        </StatusBadge>
      ),
    },
  ];
  const renewalColumns = [
    { key: 'maskedReference', header: 'Masked reference' },
    { key: 'division', header: 'Division' },
    {
      key: 'dueDate',
      header: 'Due date (SAST)',
      render: (value) => value || 'Not recorded',
    },
    {
      key: 'status',
      header: 'Status',
      render: (value) => <StatusBadge status={value === 'Lapsed' ? 'danger' : 'info'}>{value}</StatusBadge>,
    },
  ];

  if (!isAuthorized) {
    return (
      <Alert tone="danger" title="Operations support dashboard access denied" role="alert">
        This read-only dashboard is limited to supporting_role accounts assigned to Operations.
      </Alert>
    );
  }

  const linkReadinessChecks = summary.data
    ? [
        {
          id: 'meet-link',
          label: `${summary.data.activeGroupsMissingMeetLink} of ${summary.data.activeTutorGroups} active groups lack an assigned Meet room`,
          complete: summary.data.activeTutorGroups > 0 &&
            summary.data.activeGroupsMissingMeetLink === 0,
          description: 'The API returns only missing-link counts; it never returns Meet URLs.',
        },
        {
          id: 'whatsapp-link',
          label: `${summary.data.activeGroupsMissingWhatsappLink} of ${summary.data.activeTutorGroups} active groups lack an active WhatsApp invite`,
          complete: summary.data.activeTutorGroups > 0 &&
            summary.data.activeGroupsMissingWhatsappLink === 0,
          description: 'The API returns only missing-link counts; it never returns invite URLs.',
        },
      ]
    : [
        {
          id: 'meet-link',
          label: 'Fixed room has an active Meet URL',
          complete: false,
          description: 'Loading department-scoped readiness counts; no URL is queried or displayed.',
        },
        {
          id: 'whatsapp-link',
          label: 'Hive group has an active WhatsApp invite',
          complete: false,
          description: 'Loading department-scoped readiness counts; no invite URL is queried or displayed.',
        },
      ];

  return (
    <DashboardShell
      currentUser={currentUser}
      roleLabel="Operations Manager Support"
      title="Operations Coordinator Dashboard"
      titleId="operations-support-dashboard-title"
      description="Coordinate daily follow-ups and link-readiness checks without Operations Manager permissions or access to finance and welfare data."
    >
      <DashboardGridItem span={12}>
        <KpiRow
          items={[
            {
              id: 'registration-followups',
              label: 'Registrations Awaiting Activation',
              value: summary.data
                ? summary.data.registrationsAwaitingActivation
                : 'Pending',
              delta: summary.data
                ? 'Paid registrations whose enrollment lifecycle is still pending; no student details are returned.'
                : summary.error?.message || 'Loading the Operations-support-scoped count.',
              status: summary.data ? 'neutral' : 'warning',
              loading: summary.isPending,
            },
            {
              id: 'active-subscriptions',
              label: 'Active Subscriptions',
              value: summary.data ? summary.data.activeSubscriptionsCount : 'Pending',
              delta: summary.data
                ? 'Paid subscriptions with a live, non-demo tutor-group assignment.'
                : summary.error?.message || 'Loading the Operations-support-scoped active subscription count.',
              status: summary.data ? 'info' : 'warning',
              loading: summary.isPending,
            },
            {
              id: 'renewals-eight-days',
              label: 'Renewals Due in 3–8 Days',
              value: summary.data ? summary.data.renewalsDue8DaysCount : 'Pending',
              delta: summary.data
                ? `${summary.data.lapsedCount} lapsed; ${summary.data.unscheduledRenewalCount} active subscriptions are unscheduled.`
                : summary.error?.message || 'Loading the Operations-support-scoped renewal counts.',
              status: summary.data ? 'info' : 'warning',
              loading: summary.isPending,
            },
            {
              id: 'renewals-two-days',
              label: 'Renewals Due in 0–2 Days',
              value: summary.data ? summary.data.renewalsDue2DaysCount : 'Pending',
              delta: summary.data
                ? `${summary.data.activeSubscriptionsCount} active paid subscriptions; dates are based on the saved renewal date.`
                : summary.error?.message || 'Loading the Operations-support-scoped renewal counts.',
              status: summary.data ? 'info' : 'warning',
              loading: summary.isPending,
            },
            {
              id: 'session-sla',
              label: '24h Session-Log SLA',
              value: complianceValue,
              delta: compliance
                ? compliance.expectedSessionsCount === 0
                  ? 'No scheduled occurrences were found in the last 30 SAST days.'
                  : `${compliance.onTimeSessionCount} on time, ${compliance.lateSessionCount} late, ${compliance.missingSessionCount} missing after the 24-hour grace period, of ${compliance.expectedSessionsCount} expected; SLA rate includes only elapsed 24-hour deadlines.`
                : summary.error?.message || 'Loading the scoped server-aggregated session summary.',
              status: summary.error ? 'danger' : compliance?.expectedSessionsCount > 0 ? 'info' : 'warning',
              loading: summary.isPending,
            },
          ]}
        />
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <Card
          as="section"
          title="Missing-session chase queue"
          subtitle="Only scheduled occurrences past the 24-hour grace period; safe operational metadata only."
        >
          <DataTable
            label="Paginated Operations Support missing-session queue"
            columns={missingColumns}
            rows={missingSessions.data?.items || []}
            rowKey={(row) => `${row.groupId}-${row.scheduledStartSast}`}
            loading={missingSessions.isPending}
            emptyState={(
              <EmptyState
                title={missingSessions.error ? 'Missing-session queue unavailable' : 'No sessions past the 24-hour grace period'}
                description={missingSessions.error?.message || 'There are no scheduled session occurrences requiring a missing-log follow-up.'}
              />
            )}
          />
          {missingSessions.data?.totalCount > CHASE_PAGE_SIZE && (
            <div className={styles.queueControls}>
              <Button
                variant="secondary"
                disabled={missingSessionPage <= 1 || missingSessions.isFetching}
                onClick={() => setMissingSessionPage((page) => Math.max(1, page - 1))}
              >
                Previous
              </Button>
              <span>Page {missingSessions.data.page} · {missingSessions.data.totalCount} missing sessions</span>
              <Button
                variant="secondary"
                disabled={!missingSessions.data.hasNextPage || missingSessions.isFetching}
                onClick={() => setMissingSessionPage((page) => page + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </Card>
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <Card as="section" title="Masked renewal follow-ups" subtitle="Reference suffix, division, due date, and status only; no student contacts or payment amounts.">
          <DataTable
            label="Masked Operations Support renewal queue"
            columns={renewalColumns}
            rows={renewalFollowUps.data?.items || []}
            loading={renewalFollowUps.isPending}
            emptyState={(
              <EmptyState
                title={renewalFollowUps.error ? 'Renewal follow-ups unavailable' : 'No subscriptions due in the next 8 days'}
                description={renewalFollowUps.error?.message || 'The scoped renewal queue returned no due or lapsed records.'}
              />
            )}
          />
        </Card>
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <ChecklistPanel
          title="Fixed room & WhatsApp Hive link readiness"
          description={summary.data
            ? `Readiness counts cover ${summary.data.activeTutorGroups} active groups; actual Meet and invite URLs are never returned.`
            : 'Waiting for an authorized summary; pending is not a statement that links are missing or ready.'}
          items={linkReadinessChecks}
        />
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <Card
          as="section"
          title="Backend access gaps"
          subtitle="Untracked queues remain pending; this dashboard calls only the scoped summary route."
        >
          <ul className={styles.gapList}>
            <li>
              <code>GET /api/support/operations/summary</code> — activation, group-link readiness, active-subscription, renewal, and scheduled-session compliance counts.
            </li>
            <li>
              <code>GET /api/support/operations/renewals/due</code> and <code>GET /api/support/operations/session-compliance/missing</code> — paged masked renewal references and scheduled missing-session metadata.
            </li>
            <li>
              A per-group readiness queue is not exposed yet; only aggregate counts are available, and no URL values are returned.
            </li>
          </ul>
          <p className={styles.gapNote}>
            Proposed endpoints should enforce the Operations department claim and supporting_role server-side, with no finance totals, welfare pulse data, payout information, or role-administration fields.
          </p>
        </Card>
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <Card
          as="section"
          title="Read access status"
          subtitle="Only scoped summary and safe chase-list endpoints are requested."
        >
          <p>Active subscriptions, saved renewal-date counts, 24-hour session-log SLA, and the missing-session chase queue are live. No bank, payout, salary, student-contact, or welfare-pulse fields are requested.</p>
        </Card>
      </DashboardGridItem>
    </DashboardShell>
  );
}
