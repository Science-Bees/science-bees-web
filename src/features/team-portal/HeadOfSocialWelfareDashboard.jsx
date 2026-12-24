import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  getTutorWelfarePulseTrend,
  getTutorWelfarePulses,
} from '@entities/operations';
import { BUSINESS_PLAN_2027, formatSastDate, formatZar } from '@shared/config';
import {
  ActionQueuePanel,
  Alert,
  Card,
  ChartPanel,
  DashboardGridItem,
  DashboardPendingState,
  DashboardShell,
  DataTable,
  KpiRow,
  StatusBadge,
} from '@shared/ui';
import styles from './HeadOfSocialWelfareDashboard.module.css';

const EMPTY_ARRAY = [];
const WELFARE_POOL_ALLOCATION = BUSINESS_PLAN_2027.poolAllocations.find(
  (allocation) => allocation.id === 'operations-welfare',
);
const PULSE_COLORS = {
  low: 'var(--color-danger-base)',
  medium: 'var(--color-warning-base)',
  high: 'var(--color-success-base)',
};
const PULSE_BADGE_STATUS = {
  low: 'danger',
  medium: 'warning',
  high: 'success',
};
const MONTH_FORMATTER = new Intl.DateTimeFormat('en-ZA', {
  month: 'short',
  year: '2-digit',
  timeZone: 'Africa/Johannesburg',
});

function createDashboardWindow() {
  const now = new Date();
  const recentStart = new Date(now.getTime() - (30 * 24 * 60 * 60 * 1000));
  return {
    toUtc: now.toISOString(),
    recentFromUtc: recentStart.toISOString(),
  };
}

function getPulseBadgeStatus(pulse) {
  return PULSE_BADGE_STATUS[String(pulse || '').toLowerCase()] || 'neutral';
}

function createPulseTrend(monthCounts, dashboardWindow) {
  const current = new Date(dashboardWindow.toUtc);
  const months = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(Date.UTC(
      current.getUTCFullYear(),
      current.getUTCMonth() - 5 + index,
      15,
    ));
    const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
    return {
      key,
      label: MONTH_FORMATTER.format(date),
      low: 0,
      medium: 0,
      high: 0,
    };
  });
  const countsByKey = new Map(monthCounts.map((month) => [
    `${month.year}-${String(month.month).padStart(2, '0')}`,
    month,
  ]));

  months.forEach((month) => {
    const counts = countsByKey.get(month.key);
    if (!counts) return;
    month.low = counts.lowCount;
    month.medium = counts.mediumCount;
    month.high = counts.highCount;
  });

  return months;
}

function stripConfidentialNotes(pulses) {
  return pulses.map(({
    id,
    tutorAccountId,
    tutorName,
    tutorGroupId,
    courseName,
    sessionDateUtc,
    pulse,
    createdAtUtc,
  }) => ({
    id,
    tutorAccountId,
    tutorName,
    tutorGroupId,
    courseName,
    sessionDateUtc,
    pulse,
    createdAtUtc,
  }));
}

function reviewPulseLink(onNavigateView) {
  return (
    <a
      className={styles.reviewLink}
      href="/team"
      onClick={(event) => {
        if (!onNavigateView) return;
        event.preventDefault();
        onNavigateView('welfare');
      }}
    >
      Review in Welfare
    </a>
  );
}

function PulseTrendChart({ months }) {
  const maxTotal = Math.max(
    1,
    ...months.map((month) => month.low + month.medium + month.high),
  );

  return (
    <div className={styles.pulseChart} aria-label="Monthly tutor welfare pulse counts">
      {months.map((month) => {
        const total = month.low + month.medium + month.high;
        return (
          <div className={styles.pulseMonth} key={month.key}>
            <strong>{month.label}</strong>
            <div
              className={styles.barTrack}
              role="img"
              aria-label={`${month.label}: ${month.low} low, ${month.medium} medium, ${month.high} high pulse reports`}
            >
              {['low', 'medium', 'high'].map((level) => (
                <span
                  className={styles.barSegment}
                  key={level}
                  style={{
                    backgroundColor: PULSE_COLORS[level],
                    width: `${(month[level] / maxTotal) * 100}%`,
                  }}
                />
              ))}
            </div>
            <span className={styles.monthTotal}>{total} total</span>
            <div className={styles.pulseCounts}>
              {['low', 'medium', 'high'].map((level) => (
                <span key={level}>
                  <StatusBadge status={getPulseBadgeStatus(level)}>{level}</StatusBadge>
                  <span className={styles.count}>{month[level]}</span>
                </span>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function HeadOfSocialWelfareDashboard({
  currentUser,
  onNavigateView,
}) {
  const [dashboardWindow] = useState(createDashboardWindow);
  const isAuthorized = currentUser?.role === 'wellness_welfare';
  const recentPulseQuery = useQuery({
    queryKey: [
      'welfare-dashboard-pulses',
      'recent',
      dashboardWindow.recentFromUtc,
      dashboardWindow.toUtc,
    ],
    queryFn: async ({ signal }) => {
      const page = await getTutorWelfarePulses({
        fromUtc: dashboardWindow.recentFromUtc,
        toUtc: dashboardWindow.toUtc,
        page: 1,
        pageSize: 100,
        signal,
      });
      return {
        ...page,
        items: stripConfidentialNotes(page.items || []),
      };
    },
    enabled: isAuthorized,
    retry: false,
  });
  const trendPulseQuery = useQuery({
    queryKey: [
      'welfare-dashboard-pulses',
      'trend',
      6,
    ],
    queryFn: ({ signal }) => getTutorWelfarePulseTrend({
      months: 6,
      signal,
    }),
    enabled: isAuthorized,
    retry: false,
  });

  if (!isAuthorized) {
    return (
      <Alert tone="danger" title="Welfare dashboard access denied" role="alert">
        Confidential tutor welfare data is available only to the wellness_welfare role.
      </Alert>
    );
  }

  const recentPulses = recentPulseQuery.data?.items || EMPTY_ARRAY;
  const trendPulses = trendPulseQuery.data?.months || EMPTY_ARRAY;
  const lowPulseTutorCount = trendPulseQuery.data?.lowTutorCountLast30Days || 0;
  const pulseTrend = createPulseTrend(trendPulses, dashboardWindow);
  const lowPulseQueue = recentPulses
    .filter((item) => String(item.pulse || '').toLowerCase() === 'low')
    .slice(0, 20);
  const pulseQueryError = recentPulseQuery.error || trendPulseQuery.error;

  return (
    <DashboardShell
      currentUser={currentUser}
      roleLabel="Head of Social & Welfare"
      title="Tutor Well-being & Retention"
      titleId="head-of-social-welfare-dashboard-title"
      description="Support tutor well-being, prevent burnout, and strengthen retention. Pulse data is visible only to Social & Welfare."
    >
      {pulseQueryError && (
        <DashboardGridItem span={12}>
          <Alert tone="danger" title="Welfare pulse data unavailable" role="alert">
            {pulseQueryError.message}
          </Alert>
        </DashboardGridItem>
      )}

      <DashboardGridItem span={12}>
        <KpiRow
          items={[
            {
              id: 'active-tutor-retention',
              label: 'Active Tutor Count & Retention Rate',
              value: 'Pending',
              delta: 'Tutor roster and cohort-retention endpoints are restricted to Academic, Operations, or Supa Director roles.',
              status: 'warning',
            },
            {
              id: 'burnout-risk',
              label: 'Tutors at Burnout Risk',
              value: trendPulseQuery.isPending
                ? 'Loading'
                : trendPulseQuery.error
                ? 'Unavailable'
                : lowPulseTutorCount,
              delta: trendPulseQuery.isPending
                ? 'Checking the aggregate welfare pulse summary.'
                : trendPulseQuery.error
                ? 'Aggregate welfare pulse summary could not be loaded; no risk count is shown.'
                : 'Distinct tutors with a low pulse in the last 30 days; pulse-only signal, not a diagnosis. Missed logs and overload are not accessible to this role.',
              status: trendPulseQuery.error
                ? 'danger'
                : lowPulseTutorCount > 0
                ? 'warning'
                : 'neutral',
              loading: trendPulseQuery.isPending,
            },
            {
              id: 'check-in-completion',
              label: 'Monthly Check-In Completion',
              value: 'Pending',
              delta: 'No monthly tutor check-in tracking endpoint is exposed.',
              status: 'warning',
            },
            {
              id: 'welfare-pool',
              label: 'Tutor Welfare Pool Allocation',
              value: 'Target benchmark',
              delta: `${formatZar(WELFARE_POOL_ALLOCATION.perUnit)} per subscription-month (20% of the 15% company pool); live subscription/pool totals are not authorized for this role.`,
              status: 'info',
            },
            {
              id: 'grievances',
              label: 'Open Escalations / Grievance Tickets',
              value: 'Pending',
              delta: 'No authorized grievance or escalation-tracking API is available.',
              status: 'warning',
            },
          ]}
        />
      </DashboardGridItem>

      <DashboardGridItem span={6}>
        <ChartPanel
          title="Tutor workload distribution"
          insight="Tutor schedules, assigned-student counts, and session logs are not exposed to the wellness_welfare role, so workload outliers cannot be calculated."
          chartType="bar"
          hasData={false}
          emptyTitle="Workload data is not available to this role"
          emptyDescription="No tutor roster, availability, assigned-student, or session-log endpoint is queried by this dashboard."
          seriesLabels={['Sessions per week', 'Assigned students per tutor']}
        />
      </DashboardGridItem>

      <DashboardGridItem span={6}>
        <ChartPanel
          title="Attendance / morale correlation"
          insight="An anonymized pulse trend is available below, but attendance and late/missed session-log data are restricted to other roles and are not correlated here."
          chartType="line"
          hasData={false}
          emptyTitle="Attendance correlation is pending"
          emptyDescription="The wellness role cannot access class attendance or Operations session-delivery logs. No correlation is inferred from pulse-only data."
          seriesLabels={['Class attendance drop-off', 'Missed/late tutor logs', 'Anonymized pulse trend']}
        />
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <ChartPanel
          title="Anonymized tutor pulse trend"
          insight="Monthly low, medium, and high pulse counts are database aggregates of reported morale signals; the distinct low-pulse tutor KPI is calculated separately for the latest 30 days."
          chartType="stacked-bar"
          loading={trendPulseQuery.isPending}
          hasData={trendPulses.length > 0}
          emptyTitle={trendPulseQuery.error ? 'Pulse trend unavailable' : 'No pulse submissions in this period'}
          emptyDescription={trendPulseQuery.error?.message || 'Recent welfare pulse submissions will appear here as aggregate monthly counts.'}
          seriesLabels={['Low pulses', 'Medium pulses', 'High pulses']}
        >
          <PulseTrendChart months={pulseTrend} />
        </ChartPanel>
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <ActionQueuePanel
          title="Confidential low-pulse & support alert queue"
          description={`Visible only to wellness_welfare. This table shows the latest ${recentPulseQuery.data?.items?.length || 0} pulse records in the selected window; use the Welfare workspace for paginated review. Pulse severity is not presented as follow-up status, and confidential notes are omitted.`}
          items={lowPulseQueue}
          loading={recentPulseQuery.isPending}
          columns={[
            { key: 'tutorName', header: 'Tutor' },
            { key: 'courseName', header: 'Offering' },
            {
              key: 'sessionDateUtc',
              header: 'Session date',
              render: (value) => formatSastDate(value),
            },
            {
              key: 'pulse',
              header: 'Severity',
              render: (value) => (
                <StatusBadge status={getPulseBadgeStatus(value)}>
                  {String(value || 'Unknown').toLowerCase()} pulse
                </StatusBadge>
              ),
            },
            {
              key: 'id',
              header: 'Follow-up',
              render: () => reviewPulseLink(onNavigateView),
            },
          ]}
          emptyTitle={recentPulseQuery.error ? 'Pulse queue unavailable' : 'No low pulses in the last 30 days'}
          emptyDescription={recentPulseQuery.error?.message || 'No recent low-pulse entries were returned. This does not indicate check-in completion or grievance status.'}
        />
      </DashboardGridItem>

      <DashboardGridItem span={6}>
        <Card
          as="section"
          title="Monthly check-in tracker"
          subtitle="Due, completed, and overdue status by tutor is not stored in an accessible tracker."
        >
          <DashboardPendingState
            title="Check-in tracking is not connected"
            description="A monthly check-in endpoint is needed before due, completed, or overdue counts can be shown."
          />
        </Card>
      </DashboardGridItem>

      <DashboardGridItem span={6}>
        <Card
          as="section"
          title="Data / airtime welfare stipend status"
          subtitle="No Social & Welfare-authorized stipend status source is available."
        >
          <DashboardPendingState
            title="Stipend records are not available"
            description="Finance-owned payment data is not queried here. No bank account numbers or stipend details are exposed."
          />
        </Card>
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <Card
          as="section"
          title="Four-tier grievance / escalation summary"
          subtitle="Confidential grievance narratives and status counts require an authorized grievance tracker."
        >
          <DashboardPendingState
            title="Grievance workflow is not connected"
            description="No grievance API or defined four-tier status feed is exposed. No ticket counts or narratives are fabricated."
          />
        </Card>
      </DashboardGridItem>

      {trendPulses.length > 0 && (
        <DashboardGridItem span={12}>
          <Card
            as="section"
            title="Pulse trend data (aggregate)"
            subtitle="An accessible tabular equivalent for the aggregate chart; no tutor names or confidential notes are included."
          >
            <DataTable
              label="Aggregate monthly tutor pulse counts"
              columns={[
                { key: 'label', header: 'Month' },
                { key: 'low', header: 'Low', numeric: true },
                { key: 'medium', header: 'Medium', numeric: true },
                { key: 'high', header: 'High', numeric: true },
              ]}
              rows={pulseTrend}
              rowKey="key"
            />
          </Card>
        </DashboardGridItem>
      )}
    </DashboardShell>
  );
}
