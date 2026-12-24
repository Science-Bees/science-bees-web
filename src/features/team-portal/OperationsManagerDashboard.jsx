import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bar } from 'react-chartjs-2';
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import { getWorkflowAnalytics } from '@entities/analytics';
import { getOperationsMeetingRooms } from '@entities/meeting-room';
import {
  getRenewalSummary,
  getSessionComplianceSummary,
  getSessionDeliveryLogs,
  getMissingSessionChasePage,
} from '@entities/operations';
import { getRegistrationPaymentReview } from '@entities/registration';
import {
  getTutorGroupOverview,
  getTutorGroupWhatsappAssignments,
} from '@entities/tutor-group';
import {
  ActionQueuePanel,
  Alert,
  Button,
  Card,
  ChartPanel,
  ChecklistPanel,
  DashboardGridItem,
  DashboardShell,
  DataTable,
  EmptyState,
  KpiRow,
  Skeleton,
  StatusBadge,
  getChartTokens,
} from '@shared/ui';
import styles from './OperationsManagerDashboard.module.css';

ChartJS.register(BarElement, CategoryScale, Legend, LinearScale, Tooltip);

const SESSION_LOG_WINDOW_DAYS = 28;
const CHASE_PAGE_SIZE = 25;
const EMPTY_ARRAY = [];
const OPERATIONAL_CHECKLIST = [
  {
    id: 'paia-manual',
    label: 'Section 51 PAIA Manual',
    complete: false,
    description: 'Completion status is not exposed by an authorized Operations endpoint.',
  },
  {
    id: 'operations-manual',
    label: 'Director Operations Manual',
    complete: false,
    description: 'No authoritative Operations-manual status endpoint is available.',
  },
  {
    id: 'mandatory-recording',
    label: 'Mandatory recording enforcement',
    complete: false,
    description: 'Recording-enforcement status is not exposed by the inspected APIs.',
  },
];

function getStatusTone(status) {
  const value = String(status || '').toLowerCase();
  if (['ready', 'complete', 'confirmed', 'verified', 'on time'].includes(value)) return 'success';
  if (['needs correction', 'needscorrection', 'failed', 'blocked'].includes(value)) return 'danger';
  if (['late', 'pending', 'gap', 'not exposed', 'unknown'].includes(value)) return 'warning';
  return 'neutral';
}

function getGroupDetails(item) {
  return item?.group || item;
}

function getSastComplianceRange() {
  const dateParts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Johannesburg',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date()).reduce((parts, item) => {
    parts[item.type] = item.value;
    return parts;
  }, {});
  const toDate = `${dateParts.year}-${dateParts.month}-${dateParts.day}`;
  const from = new Date(`${toDate}T00:00:00Z`);
  from.setUTCDate(from.getUTCDate() - 27);
  return {
    fromDateSast: from.toISOString().slice(0, 10),
    toDateSast: toDate,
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

function internalLink(label, view, onNavigateView, className = '') {
  return (
    <a
      href="/team"
      className={`${styles.drilldown} ${className}`}
      onClick={(event) => {
        if (!onNavigateView) return;
        event.preventDefault();
        onNavigateView(view);
      }}
    >
      {label}
    </a>
  );
}

export default function OperationsManagerDashboard({
  currentUser,
  companyProfile,
  companyProfileError,
  companyProfileLoaded,
  onNavigateView,
}) {
  const charts = getChartTokens();
  const complianceRange = getSastComplianceRange();
  const [missingSessionPage, setMissingSessionPage] = useState(1);
  const logsQuery = useQuery({
    queryKey: ['operations-dashboard-session-logs'],
    queryFn: ({ signal }) => {
      const to = new Date();
      const from = new Date(to.getTime() - SESSION_LOG_WINDOW_DAYS * 24 * 60 * 60 * 1000);
      return getSessionDeliveryLogs({
        fromUtc: from.toISOString(),
        toUtc: to.toISOString(),
        status: 'Submitted',
        signal,
      });
    },
    refetchOnWindowFocus: false,
    retry: false,
  });
  const complianceQuery = useQuery({
    queryKey: [
      'operations-dashboard-session-compliance',
      complianceRange.fromDateSast,
      complianceRange.toDateSast,
    ],
    queryFn: ({ signal }) => getSessionComplianceSummary({
      ...complianceRange,
      signal,
    }),
    refetchOnWindowFocus: false,
    retry: false,
  });
  const renewalSummaryQuery = useQuery({
    queryKey: ['operations-renewal-summary'],
    queryFn: ({ signal }) => getRenewalSummary(signal),
    refetchOnWindowFocus: false,
    retry: false,
  });
  const missingSessionQuery = useQuery({
    queryKey: [
      'operations-dashboard-missing-sessions',
      complianceRange.fromDateSast,
      complianceRange.toDateSast,
      missingSessionPage,
    ],
    queryFn: ({ signal }) => getMissingSessionChasePage({
      ...complianceRange,
      page: missingSessionPage,
      pageSize: CHASE_PAGE_SIZE,
      signal,
    }),
    refetchOnWindowFocus: false,
    retry: false,
  });
  const workflowQuery = useQuery({
    queryKey: ['workflow-analytics'],
    queryFn: ({ signal }) => getWorkflowAnalytics(signal),
    retry: false,
  });
  const paymentReviewQuery = useQuery({
    queryKey: ['registration-payment-review'],
    queryFn: ({ signal }) => getRegistrationPaymentReview(signal),
    refetchInterval: 30000,
    retry: false,
  });
  const groupOverviewQuery = useQuery({
    queryKey: ['operations-dashboard-group-overview'],
    queryFn: ({ signal }) => getTutorGroupOverview({ includeInactive: false, signal }),
    retry: false,
  });
  const whatsappQuery = useQuery({
    queryKey: ['operations-tutor-group-whatsapp'],
    queryFn: ({ signal }) => getTutorGroupWhatsappAssignments(signal),
    retry: false,
  });
  const meetingRoomsQuery = useQuery({
    queryKey: ['operations-meeting-rooms'],
    queryFn: ({ signal }) => getOperationsMeetingRooms({ signal }),
    retry: false,
  });

  const logs = logsQuery.data || EMPTY_ARRAY;
  const payments = paymentReviewQuery.data || EMPTY_ARRAY;
  const paymentHandoffs = payments.filter((item) => item.operationsProofStatus !== 'Confirmed');
  const workflows = workflowQuery.data;
  const renewalMetrics = renewalSummaryQuery.data;
  const activeGroups = groupOverviewQuery.data || EMPTY_ARRAY;
  const whatsappAssignments = whatsappQuery.data || EMPTY_ARRAY;
  const meetingRooms = meetingRoomsQuery.data || EMPTY_ARRAY;
  const activeRooms = meetingRooms.filter((room) => room.isActive);
  const readyRooms = activeRooms.filter((room) =>
    typeof room.url === 'string' && room.url.trim().length > 0
  );
  const sessionLogRate = complianceQuery.data;
  const unverifiedLogs = logs.filter((log) => !log.operationsVerifiedAtUtc);
  const readyChecklist = useMemo(() => {
    const highSchoolAgreement = companyProfile?.highSchoolClientParentAgreementUrl;
    const universityAgreement = companyProfile?.universityClientAgreementUrl;
    return [
      ...OPERATIONAL_CHECKLIST,
      {
        id: 'hs-agreement',
        label: 'High School student & parent agreement',
        complete: Boolean(highSchoolAgreement),
        description: companyProfileError
          ? 'Company profile could not be loaded.'
          : !companyProfileLoaded
            ? 'Company profile is loading; agreement status is pending.'
            : highSchoolAgreement
            ? 'Configured in company profile; agreement contents are not displayed here.'
            : 'No agreement URL is configured in company profile.',
      },
      {
        id: 'university-agreement',
        label: 'University client agreement',
        complete: Boolean(universityAgreement),
        description: companyProfileError
          ? 'Company profile could not be loaded.'
          : !companyProfileLoaded
            ? 'Company profile is loading; agreement status is pending.'
            : universityAgreement
            ? 'Configured in company profile; agreement contents are not displayed here.'
            : 'No agreement URL is configured in company profile.',
      },
    ];
  }, [companyProfile, companyProfileError, companyProfileLoaded]);

  const roomsLoading = meetingRoomsQuery.isPending;
  const roomsFailed = Boolean(meetingRoomsQuery.error);
  const readyRoomValue = roomsFailed
    ? 'Unavailable'
    : roomsLoading
      ? 'Loading'
      : `${readyRooms.length} / ${activeRooms.length}`;
  const logRateValue = complianceQuery.error
    ? 'Unavailable'
    : complianceQuery.isPending
      ? 'Loading'
    : sessionLogRate?.expectedSessionsCount === 0
      ? 'No sessions scheduled yet'
      : sessionLogRate?.slaCompliancePct != null
        ? `${sessionLogRate.slaCompliancePct}%`
        : 'No SLA deadlines elapsed yet';
  const logRateDetail = complianceQuery.error
    ? 'Server-aggregated session compliance could not be loaded.'
    : complianceQuery.isPending
      ? 'Loading server-aggregated session compliance.'
      : sessionLogRate?.expectedSessionsCount > 0
        ? `${sessionLogRate.onTimeCount} on time, ${sessionLogRate.lateCount} late, ${sessionLogRate.missingCount} missing after the 24-hour grace period, and ${sessionLogRate.awaitingLogCount} still within grace; SLA rate includes only elapsed 24-hour deadlines.`
        : 'No sessions scheduled yet in the selected SAST range.';

  const throughputData = {
    labels: ['Last 28 days'],
    datasets: [
      {
        label: 'Expected sessions',
        data: [sessionLogRate?.expectedSessionsCount ?? 0],
        backgroundColor: charts.primary,
        borderColor: charts.primary,
        borderWidth: 1,
      },
      {
        label: 'On time',
        data: [sessionLogRate?.onTimeCount ?? 0],
        backgroundColor: charts.success,
        borderColor: charts.success,
        borderWidth: 1,
      },
      {
        label: 'Late',
        data: [sessionLogRate?.lateCount ?? 0],
        backgroundColor: charts.warning,
        borderColor: charts.warning,
        borderWidth: 1,
      },
      {
        label: 'Missing after 24h',
        data: [sessionLogRate?.missingCount ?? 0],
        backgroundColor: charts.danger,
        borderColor: charts.danger,
        borderWidth: 1,
      },
    ],
  };
  const throughputOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'bottom', labels: { color: charts.text } },
      tooltip: {
        callbacks: {
          label: (context) => `${context.dataset.label}: ${context.parsed.y}`,
        },
      },
    },
    scales: {
      x: { stacked: false, ticks: { color: charts.muted }, grid: { display: false } },
      y: {
        beginAtZero: true,
        ticks: { color: charts.muted, precision: 0 },
        grid: { color: charts.border },
      },
    },
  };

  const roomById = useMemo(
    () => new Map(meetingRooms.map((room) => [room.id, room])),
    [meetingRooms],
  );
  const whatsappByGroupId = useMemo(
    () => new Map(whatsappAssignments.map((item) => [item.groupId, item])),
    [whatsappAssignments],
  );
  const groupRows = activeGroups.map((overview) => {
    const group = getGroupDetails(overview);
    const whatsapp = whatsappByGroupId.get(group.id);
    const scheduleReady = (group.schedule || []).length >= 2;
    const meetRoom = group.assignedMeetLinkId
      ? roomById.get(group.assignedMeetLinkId)
      : null;
    const meetReady = meetingRoomsQuery.error
      ? null
      : Boolean(meetRoom?.isActive && meetRoom.url);
    const whatsappReady = whatsappQuery.error
      ? null
      : Boolean(whatsapp?.whatsappGroupUrl || group.whatsappUrls?.some(Boolean));
    const readiness = [
      groupOverviewQuery.error ? null : scheduleReady,
      meetReady,
      whatsappReady,
    ];
    const readyCount = readiness.filter((value) => value === true).length;
    const unknownCount = readiness.filter((value) => value === null).length;
    return {
      id: group.id,
      group,
      tier: group.tier,
      offering: `${group.courseCode} · ${group.courseName} · ${group.gradeOrLevel}`,
      tutor: group.tutorName || 'Unassigned',
      scheduleReady: groupOverviewQuery.error ? null : scheduleReady,
      meetReady,
      whatsappReady,
      readyCount,
      unknownCount,
      capacity: overview.remainingCapacity,
      status: unknownCount ? 'Unknown' : readyCount === 3 ? 'Ready' : 'Gap',
    };
  });

  const groupColumns = [
    { key: 'tier', header: 'Tier' },
    { key: 'offering', header: 'Offering' },
    { key: 'tutor', header: 'Tutor assigned' },
    {
      key: 'scheduleReady',
      header: '2-slot schedule',
      render: (ready) => (
        <StatusBadge status={getStatusTone(ready === null ? 'unknown' : ready ? 'ready' : 'gap')}>
          {ready === null ? 'Unavailable' : ready ? 'Ready' : 'Gap'}
        </StatusBadge>
      ),
    },
    {
      key: 'meetReady',
      header: 'Active Meet URL',
      render: (ready) => (
        <StatusBadge status={getStatusTone(ready === null ? 'unknown' : ready ? 'ready' : 'gap')}>
          {ready === null ? 'Unavailable' : ready ? 'Ready' : 'Gap'}
        </StatusBadge>
      ),
    },
    {
      key: 'whatsappReady',
      header: 'Active WhatsApp invite',
      render: (ready) => (
        <StatusBadge status={getStatusTone(ready === null ? 'unknown' : ready ? 'ready' : 'gap')}>
          {ready === null ? 'Unavailable' : ready ? 'Ready' : 'Gap'}
        </StatusBadge>
      ),
    },
    {
      key: 'capacity',
      header: 'Seats remaining',
      numeric: true,
      render: (value) => Number.isFinite(value) ? value : 'Unavailable',
    },
    {
      key: 'readiness',
      header: 'Readiness',
      render: (_, row) => (
        <span className={styles.readinessFraction}>
          {row.unknownCount ? '—' : `${row.readyCount} of 3 ready`}
          <StatusBadge status={getStatusTone(row.status)}>{row.status}</StatusBadge>
        </span>
      ),
    },
    {
      key: 'open',
      header: '',
      render: () => internalLink(
        'Open links',
        'tutor-whatsapp-groups',
        onNavigateView,
        styles.tableLink,
      ),
    },
  ];

  const priorityRows = [
    ...paymentHandoffs.map((item, index) => ({
      id: `payment-${item.id}`,
      item: `Operations payment check ${index + 1}`,
      count: 1,
      status: item.operationsProofStatus,
      action: internalLink('Open payment checks', 'payment-verification', onNavigateView),
    })),
    ...unverifiedLogs.map((log) => ({
      id: `session-${log.id}`,
      item: `${log.courseName} · Tier ${log.tier} session log`,
      count: 1,
      status: log.isLateSubmission ? 'Late' : 'Submitted',
      action: internalLink('Verify / open logs', 'session-delivery-logs', onNavigateView),
    })),
    ...(workflows?.enrollmentJobsPending > 0 ? [{
      id: 'enrollment-pending',
      item: 'Enrollment jobs pending',
      count: workflows.enrollmentJobsPending,
      status: 'Pending details',
      action: 'Registration IDs are not returned to Operations.',
    }] : []),
    ...(workflows?.enrollmentJobsFailed > 0 ? [{
      id: 'enrollment-failed',
      item: 'Failed enrollment jobs',
      count: workflows.enrollmentJobsFailed,
      status: 'Pending details',
      action: 'No Operations-authorized listing exposes retry IDs.',
    }] : []),
  ];

  const priorityColumns = [
    { key: 'item', header: 'Work item' },
    { key: 'count', header: 'Count', numeric: true },
    {
      key: 'status',
      header: 'Status',
      render: (value) => <StatusBadge status={getStatusTone(value)}>{value}</StatusBadge>,
    },
    { key: 'action', header: 'Open' },
  ];
  const missingSessionRows = missingSessionQuery.data?.items || EMPTY_ARRAY;
  const missingSessionColumns = [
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
  const renewalRows = renewalMetrics ? [
    { id: 'active', metric: 'Active subscriptions', count: renewalMetrics.activeSubscriptionsCount },
    { id: 'due-8d', metric: 'Due in 3–8 days', count: renewalMetrics.renewalsDue8DaysCount },
    { id: 'due-2d', metric: 'Due in 0–2 days', count: renewalMetrics.renewalsDue2DaysCount },
    { id: 'lapsed', metric: 'Lapsed', count: renewalMetrics.lapsedCount },
    { id: 'unscheduled', metric: 'Unscheduled active subscriptions', count: renewalMetrics.unscheduledRenewalCount },
  ] : EMPTY_ARRAY;

  const hasPrioritySourceError = Boolean(
    workflowQuery.error ||
    paymentReviewQuery.error ||
    logsQuery.error
  );
  const checklist = readyChecklist.map((item) => ({
    ...item,
    description: item.description || 'Status is not available.',
  }));
  const alerts = [
    ['Workflow summary', workflowQuery.error],
    ['Payment-review queue', paymentReviewQuery.error],
    ['Session-delivery logs', logsQuery.error],
    ['Session compliance summary', complianceQuery.error],
    ['Renewal summary', renewalSummaryQuery.error],
    ['Missing-session chase queue', missingSessionQuery.error],
    ['Tutor-group overview', groupOverviewQuery.error],
    ['WhatsApp link assignments', whatsappQuery.error],
    ['Shared meeting rooms', meetingRoomsQuery.error],
  ].filter(([, error]) => error);

  return (
    <DashboardShell
      currentUser={currentUser}
      roleLabel="Operations Manager"
      title="Operations Manager Dashboard"
      titleId="operations-manager-dashboard-title"
      description="Monitor payment handoffs, tutor-session delivery, shared rooms and class-link readiness."
    >
      {alerts.length > 0 && (
        <DashboardGridItem span={12}>
          <div className={styles.alertList} role="alert">
            {alerts.map(([label, error]) => (
              <Alert key={label} tone="danger" title={`${label} unavailable`}>
                {error.message || `The ${label.toLowerCase()} could not be loaded.`}
              </Alert>
            ))}
          </div>
        </DashboardGridItem>
      )}

      <DashboardGridItem span={12}>
        <KpiRow
          items={[
            {
              id: 'active-subscriptions',
              label: 'Active Hive Subscriptions',
              value: renewalSummaryQuery.error
                ? 'Unavailable'
                : renewalSummaryQuery.isPending
                  ? 'Loading'
                  : renewalMetrics?.activeSubscriptionsCount ?? 0,
              delta: 'Paid subscriptions with a live, non-demo tutor-group assignment; unscheduled legacy renewals remain separately counted.',
              status: renewalSummaryQuery.error ? 'danger' : 'info',
              loading: renewalSummaryQuery.isPending,
            },
            {
              id: 'pending-registrations',
              label: 'Pending Registrations / Activations',
              value: workflows
                ? `${workflows.awaitingPayment} / ${workflows.enrollmentJobsPending}`
                : 'Unavailable',
              delta: 'Awaiting payment / enrollment jobs pending, shown as separate workflow counts.',
              status: workflowQuery.error ? 'danger' : 'info',
              loading: workflowQuery.isPending,
            },
            {
              id: 'renewals-due',
              label: 'Renewals Due in 3–8 Days / 0–2 Days',
              value: renewalSummaryQuery.error
                ? 'Unavailable'
                : renewalSummaryQuery.isPending
                  ? 'Loading'
                  : `${renewalMetrics?.renewalsDue8DaysCount ?? 0} / ${renewalMetrics?.renewalsDue2DaysCount ?? 0}`,
              delta: renewalMetrics
                ? `${renewalMetrics.lapsedCount} lapsed; ${renewalMetrics.unscheduledRenewalCount} active subscriptions have no defensible due date.`
                : 'Renewal status is unavailable.',
              status: renewalSummaryQuery.error ? 'danger' : 'info',
              loading: renewalSummaryQuery.isPending,
            },
            {
              id: 'session-compliance',
              label: 'Session-Log Submission Compliance (28 Days)',
              value: logRateValue,
              delta: logRateDetail,
              status: complianceQuery.error
                ? 'danger'
                : sessionLogRate?.expectedSessionsCount > 0
                  ? 'info'
                  : 'warning',
              loading: complianceQuery.isPending,
            },
            {
              id: 'meeting-rooms',
              label: 'Active Fixed Meeting Rooms',
              value: readyRoomValue,
              delta: roomsFailed
                ? meetingRoomsQuery.error.message
                : 'Ready / total shared rooms; active rooms with a validated URL count as ready.',
              status: roomsFailed ? 'danger' : readyRooms.length ? 'success' : 'warning',
              loading: roomsLoading,
            },
          ]}
        />
      </DashboardGridItem>

      <DashboardGridItem span={6}>
        <ChartPanel
          title="28-day scheduled session-delivery throughput"
          insight="Server-aggregated expected occurrences are compared with on-time, late, and missing-after-24-hours counts; sessions awaiting the grace period remain in the denominator."
          chartType="bar"
          loading={complianceQuery.isPending}
          hasData={(sessionLogRate?.expectedSessionsCount || 0) > 0}
          emptyTitle={complianceQuery.error ? 'Session throughput unavailable' : 'No sessions scheduled yet'}
          emptyDescription={complianceQuery.error?.message || 'No scheduled occurrences were found in this SAST range.'}
          seriesLabels={[
            'Expected sessions',
            'On time',
            'Late',
            'Missing after 24 hours',
          ]}
        >
          <Bar
            data={throughputData}
            options={throughputOptions}
            role="img"
            aria-label="Expected, on-time, late, and missing-after-24-hours scheduled sessions over the last 28 days."
          />
        </ChartPanel>
      </DashboardGridItem>
      <DashboardGridItem span={6}>
        <Card as="section" title="Subscription renewal & churn flow" subtitle="Live counts use only active paid subscriptions with a live, non-demo assignment; due dates not safely determined remain unscheduled.">
          <DataTable
            label="Subscription renewal and churn counts"
            columns={[
              { key: 'metric', header: 'Metric' },
              { key: 'count', header: 'Count', numeric: true },
            ]}
            rows={renewalRows}
            loading={renewalSummaryQuery.isPending}
            emptyState={(
              <EmptyState
                title={renewalSummaryQuery.error ? 'Renewal metrics unavailable' : 'No renewal metrics returned'}
                description={renewalSummaryQuery.error?.message || 'The authorized renewal summary returned no data.'}
              />
            )}
          />
        </Card>
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <Card
          as="section"
          title="Missing-session chase queue"
          subtitle="Only scheduled occurrences past the 24-hour grace period; no student or welfare details are included."
        >
          <DataTable
            label="Paginated missing-session chase queue"
            columns={missingSessionColumns}
            rows={missingSessionRows}
            rowKey={(row) => `${row.groupId}-${row.scheduledStartSast}`}
            loading={missingSessionQuery.isPending}
            emptyState={(
              <EmptyState
                title={missingSessionQuery.error ? 'Missing-session queue unavailable' : 'No sessions past the 24-hour grace period'}
                description={missingSessionQuery.error?.message || 'No scheduled occurrence currently requires a missing-log follow-up.'}
              />
            )}
          />
          {missingSessionQuery.data?.totalCount > CHASE_PAGE_SIZE && (
            <div className={styles.queueControls}>
              <Button
                variant="secondary"
                disabled={missingSessionPage <= 1 || missingSessionQuery.isFetching}
                onClick={() => setMissingSessionPage((page) => Math.max(1, page - 1))}
              >
                Previous
              </Button>
              <span>
                Page {missingSessionQuery.data.page} · {missingSessionQuery.data.totalCount} missing sessions
              </span>
              <Button
                variant="secondary"
                disabled={!missingSessionQuery.data.hasNextPage || missingSessionQuery.isFetching}
                onClick={() => setMissingSessionPage((page) => page + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </Card>
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <ActionQueuePanel
          title="Priority operational queue"
          description="Contains only submitted session logs and payment-review records returned by Operations-authorized endpoints; the general registration list is not authorized for this role."
          items={priorityRows}
          columns={priorityColumns}
          loading={logsQuery.isPending || paymentReviewQuery.isPending || workflowQuery.isPending}
          emptyTitle={hasPrioritySourceError ? 'Operational queue unavailable' : 'No priority items returned'}
          emptyDescription={hasPrioritySourceError
            ? 'One or more sources failed; see the error alerts above. Empty results do not indicate that all items are clear.'
            : 'No submitted log awaiting verification, Operations payment handoff, or pending enrollment workflow was returned.'}
        />
        <p className={styles.pendingNote}>
          Operations cannot open RegistrationManagementPage under its current route guard; use the permitted payment-review handoff where applicable.
        </p>
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <Card as="section" title="Fixed-room & WhatsApp hive-link health" subtitle="Class links are summarized as readiness signals; raw meeting and invite URLs are not shown in this dashboard.">
          {groupOverviewQuery.isPending || whatsappQuery.isPending || meetingRoomsQuery.isPending ? (
            <div className={styles.tableSkeleton} role="status" aria-label="Loading group link health">
              <Skeleton height="2.5rem" />
              <Skeleton height="2.5rem" />
              <Skeleton height="2.5rem" />
            </div>
          ) : groupOverviewQuery.error || whatsappQuery.error || meetingRoomsQuery.error ? (
            <EmptyState
              title="Class-link readiness unavailable"
              description="At least one group, WhatsApp, or meeting-room source failed; link readiness is not inferred."
            />
          ) : (
            <DataTable
              label="Fixed room and WhatsApp hive link readiness"
              columns={groupColumns}
              rows={groupRows}
              rowKey="id"
              stickyHeader
              emptyState={(
                <EmptyState
                  title="No active tutor groups"
                  description="Active groups will appear here when their offering and tutor assignments are available."
                />
              )}
            />
          )}
        </Card>
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        {companyProfileError && (
          <Alert tone="warning" title="Company agreement configuration unavailable">
            Company profile data could not be loaded; agreement status remains pending.
          </Alert>
        )}
        <ChecklistPanel
          title="Operational compliance checklist"
          description="Only agreement URL presence comes from the existing company profile. Other items remain pending without authoritative completion tracking."
          items={checklist}
        />
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <Card as="section" title="Direct operational views" subtitle="Open the existing role-authorized workflows; their mutation and confirmation behavior remains unchanged.">
          <div className={styles.directLinks}>
            {internalLink('Payment verification', 'payment-verification', onNavigateView)}
            {internalLink('Tutor groups', 'tutor-groups', onNavigateView)}
            {internalLink('WhatsApp links & shared Meet rooms', 'tutor-whatsapp-groups', onNavigateView)}
            {internalLink('Session-delivery logs', 'session-delivery-logs', onNavigateView)}
          </div>
        </Card>
      </DashboardGridItem>
    </DashboardShell>
  );
}
