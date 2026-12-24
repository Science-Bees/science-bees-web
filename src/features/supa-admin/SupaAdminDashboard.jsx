import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bar, Line } from 'react-chartjs-2';
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { getWorkflowAnalytics } from '@entities/analytics';
import {
  getAnnualFinancialSummary,
  getFinancialSummary,
} from '@entities/finance';
import {
  getRenewalSummary,
  getSessionComplianceSummary,
} from '@entities/operations';
import { getMarketingRegistrationSummary } from '@entities/registration';
import {
  formatTeamAccountName,
  getAuditLogs,
  getAuditMetrics24h,
} from '@entities/team-account';
import { BUSINESS_PLAN_2027, formatSastDateTime, formatZar } from '@shared/config';
import {
  ActionQueuePanel,
  Alert,
  Button,
  Card,
  ChartPanel,
  ChecklistPanel,
  DashboardErrorBoundary,
  DashboardGridItem,
  DashboardPendingState,
  DashboardShell,
  getChartTokens,
  KpiRow,
  Skeleton,
  StatusBadge,
  TargetProgressCard,
  Tabs,
} from '@shared/ui';
import styles from './SupaAdminDashboard.module.css';

ChartJS.register(
  BarElement,
  CategoryScale,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
);

const DIRECTORATES = Object.freeze([
  { id: 'executive', label: 'Executive' },
  { id: 'academics', label: 'Academics' },
  { id: 'operations', label: 'Operations' },
  { id: 'wellness', label: 'Social & Welfare' },
  { id: 'finance', label: 'Finance' },
  { id: 'marketing', label: 'Marketing' },
]);

const SCENARIOS = Object.freeze([
  { id: 'conservative', label: 'Conservative · 60%', data: BUSINESS_PLAN_2027.scenarios.conservative },
  { id: 'base', label: 'Base · 100%', data: BUSINESS_PLAN_2027.scenarios.base },
  { id: 'optimistic', label: 'Optimistic · 150%', data: BUSINESS_PLAN_2027.scenarios.optimistic },
]);

const GOVERNANCE_ITEMS = Object.freeze([
  {
    id: 'cipc',
    label: 'CIPC COR14.3 / MOI and planned name change',
    description: 'Track the current company documents and planned name-change filing.',
  },
  {
    id: 'bbbee',
    label: 'B-BBEE Affidavit',
    description: 'Track the current affidavit and its renewal date.',
  },
  {
    id: 'popia',
    label: 'POPIA Policy and Section 22 breach process',
    description: 'Track policy approval, breach escalation steps, and review dates.',
  },
  {
    id: 'information-officer',
    label: 'Information Officer and Deputy registration',
    description: 'Track registration on Information Regulator eServices / BizPortal.',
  },
  {
    id: 'paia',
    label: 'Section 51 PAIA Manual and Annual Report cycle',
    description: 'Annual cycle: 1 Apr–30 Jun; submit a nil return when there were no requests.',
  },
  {
    id: 'operators',
    label: 'Operator Agreements',
    description: 'Track signed agreements and the operators they cover.',
  },
  {
    id: 'charters',
    label: 'Directorate Role Charters',
    description: 'Track approval and review dates for all directorate charters.',
  },
].map((item) => Object.freeze({
  ...item,
  complete: false,
  description: `${item.description} Tracking status is not exposed by the current API.`,
})));

const GOVERNANCE_DESCRIPTION =
  'These are checklist prompts only. No existing endpoint is an authoritative completion tracker, so statuses remain pending.';

function getSastPeriod(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Johannesburg',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(date);
  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  return `${year}-${month}`;
}

function getPeriodOptions(currentPeriod) {
  const [currentYear, currentMonth] = currentPeriod.split('-').map(Number);
  return Array.from({ length: 12 }, (_, index) => {
    const date = new Date(Date.UTC(currentYear, currentMonth - 1 - index, 1));
    return {
      value: `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`,
      label: new Intl.DateTimeFormat('en-ZA', {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(date),
    };
  }).reverse();
}

function formatMonthLabel(period) {
  const [year, month] = period.split('-').map(Number);
  return new Intl.DateTimeFormat('en-ZA', {
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}

function formatChartZar(value) {
  if (value === null || value === undefined || value === '') return '';
  const amount = Number(value);
  return Number.isFinite(amount) ? formatZar(amount) : '';
}

function createAnnualMonths(annual, year) {
  const monthByPeriod = new Map(
    (annual?.months || []).map((month) => [month.period, month])
  );
  return Array.from({ length: 12 }, (_, index) => {
    const month = index + 1;
    const period = `${year}-${String(month).padStart(2, '0')}`;
    const actual = monthByPeriod.get(period);
    return {
      period,
      label: formatMonthLabel(period),
      grossActiveBilling: actual ? Number(actual.grossActiveBilling) : null,
    };
  });
}

function getBadgeTone(status) {
  if (status === 'Review') return 'warning';
  if (status === 'Restricted') return 'neutral';
  if (status === 'Pending') return 'warning';
  if (status === 'Available') return 'info';
  if (status === 'Clear') return 'success';
  return 'neutral';
}

function PreviewMetricsCard({
  title,
  description,
  metrics,
  loading,
  error,
}) {
  return (
    <DashboardGridItem span={12}>
      <Card as="section" title={title} subtitle={description}>
        {loading ? (
          <div className={styles.previewSkeleton} role="status" aria-label={`Loading ${title}`}>
            <Skeleton width="70%" height="1rem" />
            <Skeleton width="100%" height="3rem" />
          </div>
        ) : error ? (
          <Alert tone="danger" title={`${title} is unavailable`} role="alert">
            {error.message || 'The authorized aggregate could not be loaded.'}
          </Alert>
        ) : metrics?.length ? (
          <dl className={styles.previewMetrics}>
            {metrics.map((metric) => (
              <div key={metric.label}>
                <dt>{metric.label}</dt>
                <dd>{metric.value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <DashboardPendingState
            title={`${title} data is not available`}
            description="No metric is shown because the current authorized data source returned no records."
          />
        )}
      </Card>
    </DashboardGridItem>
  );
}

function getWorkflowSignals(workflow) {
  if (!workflow) return [];
  return [
    {
      id: 'failed-enrollments',
      title: 'Failed enrollment jobs',
      count: workflow.enrollmentJobsFailed,
      view: 'registrations',
    },
    {
      id: 'late-session-logs',
      title: 'Late session logs awaiting verification',
      count: workflow.lateSessionLogsAwaitingVerification,
      view: 'audit-logs',
    },
  ];
}

export default function SupaAdminDashboard({ currentUser, onNavigateView }) {
  const isSupaDirector = currentUser?.role === 'supa_director';
  const initialPeriod = useMemo(() => getSastPeriod(), []);
  const [period, setPeriod] = useState(initialPeriod);
  const [activeDepartment, setActiveDepartment] = useState('executive');
  const [activeScenario, setActiveScenario] = useState('base');
  const [auditPreviewRequested, setAuditPreviewRequested] = useState(false);
  const periodOptions = useMemo(() => getPeriodOptions(initialPeriod), [initialPeriod]);
  const year = Number(period.slice(0, 4));

  const financeQuery = useQuery({
    queryKey: ['supa-dashboard-financial-summary', period],
    queryFn: ({ signal }) => getFinancialSummary(period, signal),
    enabled: isSupaDirector,
    refetchInterval: 300_000,
    retry: false,
  });
  const annualQuery = useQuery({
    queryKey: ['supa-dashboard-annual-finance', year],
    queryFn: ({ signal }) => getAnnualFinancialSummary(year, signal),
    enabled: isSupaDirector,
    refetchInterval: 300_000,
    retry: false,
  });
  const workflowQuery = useQuery({
    queryKey: ['supa-dashboard-workflow-analytics'],
    queryFn: ({ signal }) => getWorkflowAnalytics(signal),
    enabled: isSupaDirector,
    refetchInterval: 60_000,
    retry: false,
  });
  const marketingQuery = useQuery({
    queryKey: ['supa-dashboard-marketing-summary'],
    queryFn: ({ signal }) => getMarketingRegistrationSummary(signal),
    enabled: isSupaDirector,
    refetchInterval: 300_000,
    retry: false,
  });
  const sessionComplianceQuery = useQuery({
    queryKey: ['supa-dashboard-session-compliance'],
    queryFn: ({ signal }) => getSessionComplianceSummary({ signal }),
    enabled: isSupaDirector,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const renewalSummaryQuery = useQuery({
    queryKey: ['supa-dashboard-renewal-summary'],
    queryFn: ({ signal }) => getRenewalSummary(signal),
    enabled: isSupaDirector,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const auditMetricsQuery = useQuery({
    queryKey: ['audit-metrics-24h'],
    queryFn: ({ signal }) => getAuditMetrics24h({ signal }),
    enabled: isSupaDirector,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const auditLogsQuery = useQuery({
    queryKey: ['supa-dashboard-audit-log-preview'],
    queryFn: ({ signal }) => getAuditLogs({
      page: 1,
      pageSize: 15,
      category: 'all',
      signal,
    }),
    enabled: isSupaDirector && auditPreviewRequested,
    refetchOnWindowFocus: false,
    retry: false,
  });

  const chartColors = useMemo(() => getChartTokens(), []);
  const annualMonths = useMemo(
    () => createAnnualMonths(annualQuery.data, year),
    [annualQuery.data, year]
  );
  const securityAlerts = auditMetricsQuery.data?.securityAlerts || [];
  const failedAttempts = securityAlerts.reduce(
    (total, alert) => total + (Number(alert.failedAttempts) || 0),
    0
  );

  const poolTarget = BUSINESS_PLAN_2027.scenarios.base.companyPool / 12;
  const scenarioTabs = SCENARIOS.map((scenario) => {
    const scenarioSubscriptionMonths = scenario.data.subscriptionMonths ??
      scenario.data.revenue / BUSINESS_PLAN_2027.unitPrice;
    const averageMonthlySubscriptionMonths = scenarioSubscriptionMonths / 12;
    const monthlyTargetRevenue = scenario.data.revenue / 12;
    const revenueChartData = {
      labels: annualMonths.map((month) => month.label),
      datasets: [
        {
          label: `${year} gross active billing · actual`,
          data: annualMonths.map((month) => month.grossActiveBilling),
          borderColor: chartColors.primary,
          backgroundColor: chartColors.primary,
          pointRadius: 2,
          pointHoverRadius: 5,
          borderWidth: 2,
          tension: 0.25,
          spanGaps: false,
        },
        {
          label: `${scenario.label} 2027 · monthly average target`,
          data: annualMonths.map(() => monthlyTargetRevenue),
          borderColor: chartColors.warning,
          backgroundColor: chartColors.warning,
          borderDash: [7, 5],
          pointRadius: 0,
          borderWidth: 2,
          tension: 0,
        },
      ],
    };
    const revenueChartOptions = {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: chartColors.text },
        },
        tooltip: {
          callbacks: {
            label: (context) => {
              const amount = formatChartZar(context.parsed?.y);
              return amount
                ? `${context.dataset.label}: ${amount}`
                : `${context.dataset.label}: no recorded value`;
            },
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: chartColors.muted, maxTicksLimit: 12 },
        },
        y: {
          beginAtZero: true,
          grid: { color: chartColors.border },
          ticks: {
            color: chartColors.muted,
            callback: formatChartZar,
          },
        },
      },
    };
    const summaryItems = [
      { label: 'Projected annual revenue', value: formatZar(scenario.data.revenue) },
      { label: 'Projected tutor payout', value: formatZar(scenario.data.tutorPayout) },
      { label: 'Projected company pool', value: formatZar(scenario.data.companyPool) },
      {
        label: 'Projected annual subscription-month equivalents',
        value: scenario.data.subscriptionMonths
          ? scenario.data.subscriptionMonths.toLocaleString('en-ZA')
          : scenarioSubscriptionMonths.toLocaleString('en-ZA', { maximumFractionDigits: 1 }),
      },
      {
        label: 'Projected monthly average',
        value: `${averageMonthlySubscriptionMonths.toLocaleString('en-ZA', {
          maximumFractionDigits: 1,
        })} subscription-month equivalents`,
      },
    ];
    if (scenario.data.octoberPeak) {
      summaryItems.push({
        label: 'Base-case October peak',
        value: `${scenario.data.octoberPeak.subscriptions} subs · ${formatZar(scenario.data.octoberPeak.revenue)}`,
      });
    }

    return {
      id: scenario.id,
      label: scenario.label,
      content: (
        <div className={styles.contentGrid}>
          <DashboardGridItem span={6}>
            <ChartPanel
              title="Monthly gross revenue"
              insight={`${year} finance snapshots are compared with the selected 2027 annual projection divided into monthly averages; dashed is target and solid is actual.`}
              chartType="line"
              loading={annualQuery.isPending}
              hasData={annualMonths.some((month) => month.grossActiveBilling !== null)}
              emptyTitle={annualQuery.error ? 'Annual finance data unavailable' : 'No annual finance snapshots'}
              emptyDescription={annualQuery.error?.message ||
                `The annual finance endpoint returned no monthly snapshots for ${year}; no actual revenue series is drawn.`}
              seriesLabels={[
                `${year} gross active billing · actual`,
                `${scenario.label} 2027 average target: ${formatZar(monthlyTargetRevenue)}/month · dashed`,
              ]}
            >
              <Line
                data={revenueChartData}
                options={revenueChartOptions}
                role="img"
                aria-label={`Monthly gross active billing for ${year} compared with the ${scenario.label} 2027 monthly average revenue target`}
              />
            </ChartPanel>
          </DashboardGridItem>
          <DashboardGridItem span={6}>
            <ChartPanel
              title="Monthly subscription growth"
              insight="The available APIs do not expose a monthly active-subscription history, so no actual growth line is shown."
              chartType="line"
              hasData={false}
              emptyTitle="Subscription history is not exposed"
              emptyDescription={`The ${scenario.label} plan projects ${averageMonthlySubscriptionMonths.toLocaleString('en-ZA', {
                maximumFractionDigits: 1,
              })} average monthly subscription-month equivalents; this is a projection, not a live count.`}
              seriesLabels={[
                `${scenario.label} projection: ${averageMonthlySubscriptionMonths.toLocaleString('en-ZA', {
                  maximumFractionDigits: 1,
                })} average subscription-month equivalents per month`,
              ]}
            />
          </DashboardGridItem>
          <DashboardGridItem span={12}>
            <Card
              as="section"
              title={`${scenario.label} 2027 projection`}
              subtitle="Scenario values are planning targets from the shared business-plan constants, not live financial results."
            >
              <dl className={styles.scenarioMetrics}>
                {summaryItems.map((item) => (
                  <div key={item.label}>
                    <dt>{item.label}</dt>
                    <dd>{item.value}</dd>
                  </div>
                ))}
              </dl>
            </Card>
          </DashboardGridItem>
        </div>
      ),
    };
  });

  const allocationChartData = {
    labels: BUSINESS_PLAN_2027.poolAllocations.map((allocation) => allocation.label),
    datasets: [{
      label: '2027 pool allocation',
      data: BUSINESS_PLAN_2027.poolAllocations.map((allocation) => allocation.percent),
      backgroundColor: [
        chartColors.primary,
        chartColors.info,
        chartColors.warning,
        chartColors.success,
      ],
      borderColor: [
        chartColors.primary,
        chartColors.info,
        chartColors.warning,
        chartColors.success,
      ],
      borderWidth: 1,
      maxBarThickness: 30,
    }],
  };
  const allocationChartOptions = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (context) => `${context.parsed.x}%`,
        },
      },
    },
    scales: {
      x: {
        beginAtZero: true,
        max: 50,
        grid: { color: chartColors.border },
        ticks: {
          color: chartColors.muted,
          callback: (value) => `${value}%`,
        },
      },
      y: {
        grid: { display: false },
        ticks: { color: chartColors.text },
      },
    },
  };

  const monthlyRevenueRows = annualQuery.data?.months || [];
  const exportRows = monthlyRevenueRows.length > 0
    ? monthlyRevenueRows.map((month) => ({
        period: month.period,
        grossActiveBilling: month.grossActiveBilling,
        companyPool: month.companyCommissionRevenue,
        netMonthlyProfit: month.netMonthlyProfit,
      }))
    : financeQuery.data
      ? [{
          period: financeQuery.data.period,
          grossActiveBilling: financeQuery.data.grossActiveBilling,
          companyPool: financeQuery.data.companyCommissionRevenue,
          netMonthlyProfit: financeQuery.data.netMonthlyProfit,
        }]
      : [];
  const exportOptions = exportRows.length > 0
    ? {
        filename: 'supa-director-dashboard',
        rows: exportRows,
        columns: [
          { key: 'period', header: 'Period' },
          { key: 'grossActiveBilling', header: 'Gross active billing (ZAR)' },
          { key: 'companyPool', header: 'Company pool (ZAR)' },
          { key: 'netMonthlyProfit', header: 'Net monthly profit (ZAR)' },
        ],
        allowedRoles: ['supa_director'],
        piiRoles: [],
      }
    : undefined;

  const workflow = workflowQuery.data;
  const finance = financeQuery.data;
  const marketing = marketingQuery.data;
  const sessionCompliance = sessionComplianceQuery.data;
  const renewals = renewalSummaryQuery.data;
  const sessionSlaValue = sessionComplianceQuery.error
    ? 'Unavailable'
    : sessionComplianceQuery.isPending
      ? 'Loading'
      : sessionCompliance?.expectedSessionsCount === 0
        ? 'No sessions scheduled yet'
        : sessionCompliance?.slaCompliancePct == null
          ? 'No SLA deadlines elapsed yet'
          : `${sessionCompliance.slaCompliancePct}%`;
  const sessionSlaDetail = sessionCompliance
    ? sessionCompliance.expectedSessionsCount === 0
      ? 'No scheduled occurrences were found in the last 30 SAST days.'
      : `${sessionCompliance.onTimeCount} on time, ${sessionCompliance.lateCount} late, ${sessionCompliance.missingCount} missing after the 24-hour grace period; SLA rate includes only elapsed 24-hour deadlines.`
    : sessionComplianceQuery.error?.message || 'Loading the server-aggregated session-compliance summary.';
  const openActionRows = [
    ...getWorkflowSignals(workflow)
      .filter((signal) => signal.count > 0)
      .map((signal) => ({
        id: signal.id,
        action: signal.title,
        detail: `${signal.count} item${signal.count === 1 ? '' : 's'}`,
        status: 'Review',
        view: signal.view,
      })),
    ...(Number(finance?.missingProofCount) > 0
      ? [{
          id: 'missing-finance-proofs',
          action: 'Missing finance proofs',
          detail: `${finance.missingProofCount} item${finance.missingProofCount === 1 ? '' : 's'}`,
          status: 'Review',
          view: 'payment-verification',
        }]
      : []),
    ...securityAlerts.map((alert, index) => ({
      id: `security-alert-${index}`,
      action: 'Repeated failed-login threshold exceeded',
      detail: `${alert.failedAttempts} attempts in the last 24 hours`,
      status: 'Review',
      view: 'audit-logs',
    })),
  ];

  const departmentRows = [
    {
      id: 'academics',
      title: 'Academics',
      signal: workflow
        ? `${workflow.tutorApplicationsPending} tutor applications pending`
        : 'Aggregated status unavailable',
      status: workflow
        ? (workflow.tutorApplicationsPending > 0 ? 'Review' : 'Available')
        : 'Pending',
      previewTab: 'academics',
    },
    {
      id: 'operations',
      title: 'Operations',
      signal: sessionCompliance && renewals
        ? `${sessionSlaValue}; ${renewals.renewalsDue8DaysCount} due in 3–8 days, ${renewals.renewalsDue2DaysCount} due in 0–2 days; ${renewals.lapsedCount} lapsed`
        : 'Session / renewal status unavailable',
      status: sessionCompliance && renewals
        ? (sessionCompliance.missingCount > 0 || renewals.lapsedCount > 0 ? 'Review' : 'Available')
        : 'Pending',
      previewTab: 'operations',
    },
    {
      id: 'wellness',
      title: 'Social & Welfare',
      signal: 'Confidential welfare detail is not available to the Supa Director role',
      status: 'Restricted',
      previewTab: 'wellness',
    },
    {
      id: 'finance',
      title: 'Finance',
      signal: finance
        ? `${finance.missingProofCount} missing proof${finance.missingProofCount === 1 ? '' : 's'}`
        : 'Monthly finance summary unavailable',
      status: finance
        ? (finance.missingProofCount > 0 ? 'Review' : 'Available')
        : 'Pending',
      previewTab: 'finance',
    },
    {
      id: 'marketing',
      title: 'Marketing',
      signal: marketing
        ? `${marketing.activePaidHsCount} active HS / ${marketing.activePaidUniCount} active University; ${marketing.activePaidTotal} total active paid`
        : 'Aggregated status unavailable',
      status: marketing ? 'Available' : 'Pending',
      previewTab: 'marketing',
    },
  ];

  const departmentColumns = [
    { key: 'title', header: 'Directorate' },
    { key: 'signal', header: 'Privacy-safe status' },
    {
      key: 'status',
      header: 'State',
      render: (value) => <StatusBadge status={getBadgeTone(value)}>{value}</StatusBadge>,
    },
    {
      key: 'previewTab',
      header: 'Read-only preview',
      render: (value) => (
        <a
          className={styles.drilldownLink}
          href="#directorate-preview"
          onClick={(event) => {
            event.preventDefault();
            setActiveDepartment(value);
          }}
        >
          Preview
        </a>
      ),
    },
  ];

  const auditRows = (auditLogsQuery.data?.items || []).slice(0, 5);
  const auditColumns = [
    {
      key: 'occurredAtUtc',
      header: 'SAST time',
      render: (value) => formatSastDateTime(value),
    },
    {
      key: 'routeTemplate',
      header: 'Route template',
      render: (value, row) => value || row.endpointName || 'Route unavailable',
    },
    {
      key: 'httpMethod',
      header: 'Method',
      render: (value) => <StatusBadge status={value === 'GET' ? 'info' : 'neutral'}>{value}</StatusBadge>,
    },
    {
      key: 'statusCode',
      header: 'HTTP',
      numeric: true,
      render: (value) => (
        <StatusBadge status={value >= 400 ? 'danger' : 'success'}>{value}</StatusBadge>
      ),
    },
    {
      key: 'isSecurityFlagged',
      header: 'Security',
      render: (value) => (
        <StatusBadge status={value ? 'danger' : 'neutral'}>
          {value ? 'Flagged' : 'No flag'}
        </StatusBadge>
      ),
    },
    {
      key: 'open',
      header: 'Drill down',
      render: () => (
        <a
          className={styles.drilldownLink}
          href="/team"
          onClick={(event) => {
            if (!onNavigateView) return;
            event.preventDefault();
            onNavigateView('audit-logs');
          }}
        >
          Open audit logs
        </a>
      ),
    },
  ];

  const currentDepartment = DIRECTORATES.find((item) => item.id === activeDepartment);
  const periodLoading = financeQuery.isPending;
  const periodError = financeQuery.error;
  const companyPoolValue = finance?.companyCommissionRevenue;
  const workflowLoading = workflowQuery.isPending;
  const marketingLoading = marketingQuery.isPending;
  const signalSourcesFailed = Boolean(
    workflowQuery.error ||
    periodError ||
    marketingQuery.error ||
    sessionComplianceQuery.error ||
    renewalSummaryQuery.error ||
    auditMetricsQuery.error
  );

  if (!isSupaDirector) {
    return (
      <DashboardPendingState
        title="Supa Director access is required"
        description="This dashboard and its department-preview switcher are available only to the Supa Director role."
      />
    );
  }

  const directorateContent = (
    <div className={styles.contentGrid}>
      <DashboardGridItem span={12}>
        <KpiRow
          items={[
            {
              id: 'active-subscriptions',
              label: 'Total Active Subscriptions (HS + Uni)',
              value: renewals
                ? renewals.activeSubscriptionsCount
                : renewalSummaryQuery.error
                  ? 'Unavailable'
                  : 'Loading',
              delta: renewals
                ? `${renewals.activeHsCount} HS / ${renewals.activeUniCount} University; active subscriptions require a live non-demo assignment.`
                : renewalSummaryQuery.error?.message || 'Loading the server-aggregated active subscription count.',
              status: renewalSummaryQuery.error ? 'danger' : 'info',
              loading: renewalSummaryQuery.isPending,
            },
            {
              id: 'renewals-due',
              label: 'Renewals Due in 3–8 / 0–2 Days',
              value: renewals
                ? `${renewals.renewalsDue8DaysCount} / ${renewals.renewalsDue2DaysCount}`
                : renewalSummaryQuery.error
                  ? 'Unavailable'
                  : 'Loading',
              delta: renewals
                ? `${renewals.lapsedCount} lapsed; ${renewals.unscheduledRenewalCount} active subscriptions have no defensible due date.`
                : renewalSummaryQuery.error?.message || 'Loading SAST renewal counts.',
              status: renewalSummaryQuery.error ? 'danger' : 'info',
              loading: renewalSummaryQuery.isPending,
            },
            {
              id: 'active-paid-split',
              label: 'Active Paid Subscriptions (HS / University)',
              value: marketing
                ? `${marketing.activePaidHsCount} / ${marketing.activePaidUniCount}`
                : marketingQuery.error
                  ? 'Unavailable'
                  : 'Loading',
              delta: marketing
                ? `${marketing.activePaidTotal} active paid subscriptions; ${marketing.paidRegistrations} all-time paid registrations are separate. 2027 annual Base Case benchmark: ${BUSINESS_PLAN_2027.scenarios.base.highSchoolSubjectMonths} HS / ${BUSINESS_PLAN_2027.scenarios.base.universityModuleMonths} University subscription-months.`
                : marketingQuery.error?.message || 'Loading the Marketing aggregate.',
              status: marketingQuery.error ? 'danger' : 'info',
              loading: marketingQuery.isPending,
            },
            {
              id: 'gross-revenue',
              label: 'Monthly Gross Revenue',
              value: finance ? formatZar(finance.grossActiveBilling) : 'Unavailable',
              delta: `${period} · gross active billing from the finance summary`,
              status: finance ? 'info' : (periodError ? 'danger' : 'neutral'),
              loading: periodLoading,
            },
          ]}
        />
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <KpiRow
          items={[
            {
              id: 'company-pool',
              label: 'Company Pool (15%)',
              value: finance ? formatZar(finance.companyCommissionRevenue) : 'Unavailable',
              delta: `2027 Base monthly average target: ${formatZar(poolTarget)}`,
              status: finance ? 'success' : (periodError ? 'danger' : 'neutral'),
              loading: periodLoading,
            },
            {
              id: 'open-escalations',
              label: 'Open Escalations / Compliance Alerts',
              value: 'Pending',
              delta: 'No single authorized endpoint exposes a canonical open-case count.',
              status: 'warning',
            },
            {
              id: 'session-sla',
              label: 'Overall 24h Session-Log SLA Rate',
              value: sessionSlaValue,
              delta: sessionSlaDetail,
              status: sessionComplianceQuery.error
                ? 'danger'
                : sessionCompliance?.expectedSessionsCount > 0
                  ? 'info'
                  : 'warning',
              loading: sessionComplianceQuery.isPending,
            },
          ]}
        />
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        {periodError && (
          <Alert tone="danger" title="Monthly finance summary unavailable" role="alert">
            {periodError.message || 'The authorized finance summary could not be loaded.'}
          </Alert>
        )}
        {sessionComplianceQuery.error && (
          <Alert tone="danger" title="Session-compliance summary unavailable" role="alert">
            {sessionComplianceQuery.error.message || 'The authorized Operations aggregate could not be loaded.'}
          </Alert>
        )}
        {renewalSummaryQuery.error && (
          <Alert tone="danger" title="Renewal summary unavailable" role="alert">
            {renewalSummaryQuery.error.message || 'The authorized Operations renewal summary could not be loaded.'}
          </Alert>
        )}
        {workflowQuery.error && (
          <Alert tone="danger" title="Workflow aggregates unavailable" role="alert">
            {workflowQuery.error.message || 'The authorized workflow metrics could not be loaded.'}
          </Alert>
        )}
        {annualQuery.error && (
          <Alert tone="danger" title="Annual finance data unavailable" role="alert">
            {annualQuery.error.message || 'The authorized annual finance endpoint could not be loaded.'}
          </Alert>
        )}
        {marketingQuery.error && (
          <Alert tone="danger" title="Marketing aggregates unavailable" role="alert">
            {marketingQuery.error.message || 'The authorized marketing summary could not be loaded.'}
          </Alert>
        )}
        {auditMetricsQuery.error && (
          <Alert tone="danger" title="24-hour audit metrics unavailable" role="alert">
            {auditMetricsQuery.error.message || 'The audit-metrics endpoint could not be loaded.'}
          </Alert>
        )}
      </DashboardGridItem>

      <DashboardGridItem span={6}>
        {periodLoading ? (
          <Card as="section" title="2027 Base Case company pool" subtitle="Loading the selected finance period.">
            <Skeleton width="100%" height="10rem" />
          </Card>
        ) : periodError || !Number.isFinite(companyPoolValue) ? (
          <DashboardPendingState
            title="Company-pool progress is unavailable"
            description="The authorized finance summary did not provide a current company-pool value."
          />
        ) : (
          <TargetProgressCard
            title="2027 Base Case company pool"
            description="Current-period company commission compared with the 2027 annual Base Case divided across 12 months."
            current={companyPoolValue}
            target={poolTarget}
            tone="green"
            thresholds={BUSINESS_PLAN_2027.monthlyPoolThresholds.map((threshold) => ({
              value: threshold.pool,
              label: `${threshold.subscriptions} subscriptions · ${formatZar(threshold.pool)}`,
            }))}
          />
        )}
      </DashboardGridItem>

      <DashboardGridItem span={6}>
        <ChartPanel
          title="Company pool allocation"
          insight="The 2027 target pool is allocated 45/25/20/10; values are planning targets per subscription-month, not current expenditure."
          chartType="bar"
          seriesLabels={BUSINESS_PLAN_2027.poolAllocations.map((allocation) =>
            `${allocation.label}: ${allocation.percent}% · ${formatZar(allocation.perUnit)} per subscription-month`
          )}
        >
          <Bar
            data={allocationChartData}
            options={allocationChartOptions}
            role="img"
            aria-label="Horizontal bar chart of the 2027 company pool target allocations"
          />
        </ChartPanel>
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <Card
          as="section"
          title="Revenue and subscription scenarios"
          subtitle="Choose a 2027 target scenario; live financial history and projected targets are labeled separately."
        >
          <Tabs
            tabs={scenarioTabs}
            activeTab={activeScenario}
            onChange={setActiveScenario}
            ariaLabel="2027 planning scenarios"
          />
        </Card>
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <ActionQueuePanel
          title="Cross-department health snapshot"
          description="One privacy-safe signal per directorate. Preview links switch to read-only aggregate views."
          items={departmentRows}
          columns={departmentColumns}
          loading={workflowLoading || marketingLoading || periodLoading}
          emptyTitle="Department signals are unavailable"
          emptyDescription="Authorized aggregate data will appear when the existing endpoints respond."
        />
      </DashboardGridItem>

      <DashboardGridItem span={6}>
        <ChecklistPanel
          title="Governance & statutory readiness"
          description={GOVERNANCE_DESCRIPTION}
          items={GOVERNANCE_ITEMS}
        />
      </DashboardGridItem>

      <DashboardGridItem span={6}>
        <ActionQueuePanel
          title="Escalation and compliance signals"
          description="Source-specific counts only; these signals are not a deduplicated open-case register."
          items={openActionRows}
          columns={[
            { key: 'action', header: 'Signal' },
            { key: 'detail', header: 'Current count' },
            {
              key: 'status',
              header: 'State',
              render: (value) => <StatusBadge status={getBadgeTone(value)}>{value}</StatusBadge>,
            },
            {
              key: 'view',
              header: 'Review',
              render: (value) => (
                <a
                  className={styles.drilldownLink}
                  href="/team"
                  onClick={(event) => {
                    if (!onNavigateView) return;
                    event.preventDefault();
                    onNavigateView(value);
                  }}
                >
                  Open
                </a>
              ),
            },
          ]}
          loading={workflowLoading || periodLoading || auditMetricsQuery.isPending}
          emptyTitle={signalSourcesFailed
            ? 'Escalation signals unavailable'
            : 'No surfaced escalation signals'}
          emptyDescription={signalSourcesFailed
            ? 'One or more signal endpoints failed. See the error alerts above; an empty table does not mean there are no open items.'
            : 'The connected aggregate endpoints currently report no failed enrollment jobs, late logs awaiting verification, missing finance proofs, or 24-hour security flags.'}
        />
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        {securityAlerts.length > 0 ? (
          <Alert tone="danger" title="Repeated failed-login activity detected" role="alert">
            {securityAlerts.length} client fingerprint{securityAlerts.length === 1 ? '' : 's'}
            {' '}exceeded the 24-hour threshold ({failedAttempts.toLocaleString('en-ZA')} failed
            attempts total). Fingerprints are intentionally not displayed here.
          </Alert>
        ) : auditMetricsQuery.isPending && !auditMetricsQuery.error ? (
          <Card as="section" title="24-hour security summary">
            <Skeleton width="70%" height="1.25rem" />
          </Card>
        ) : null}
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <ChartPanel
          title="24-hour API activity by HTTP method"
          insight="Request counts are grouped by UTC hour by the audit-metrics endpoint; labels are rendered in SAST."
          chartType="line"
          loading={auditMetricsQuery.isPending}
          hasData={(auditMetricsQuery.data?.buckets || []).length > 0}
          emptyTitle={auditMetricsQuery.error ? 'API activity data unavailable' : 'No API activity buckets'}
          emptyDescription={auditMetricsQuery.error?.message ||
            'The audit-metrics endpoint returned no hourly buckets for the last 24 hours.'}
          seriesLabels={['GET requests', 'POST requests', 'PATCH requests', 'PUT requests', 'DELETE requests']}
        >
          <Line
            data={{
              labels: (auditMetricsQuery.data?.buckets || []).map((bucket) =>
                new Intl.DateTimeFormat('en-ZA', {
                  timeZone: 'Africa/Johannesburg',
                  hour: '2-digit',
                  minute: '2-digit',
                }).format(new Date(bucket.hourUtc))
              ),
              datasets: [
                { key: 'get', label: 'GET', color: chartColors.info },
                { key: 'post', label: 'POST', color: chartColors.success },
                { key: 'patch', label: 'PATCH', color: chartColors.primary },
                { key: 'put', label: 'PUT', color: chartColors.warning },
                { key: 'delete', label: 'DELETE', color: chartColors.danger },
              ].map((method) => ({
                label: method.label,
                data: (auditMetricsQuery.data?.buckets || []).map((bucket) => bucket[method.key] ?? 0),
                borderColor: method.color,
                backgroundColor: method.color,
                pointRadius: 2,
                pointHoverRadius: 5,
                borderWidth: 2,
                tension: 0.25,
              })),
            }}
            options={{
              responsive: true,
              maintainAspectRatio: false,
              interaction: { mode: 'index', intersect: false },
              plugins: {
                legend: { position: 'bottom', labels: { color: chartColors.text } },
              },
              scales: {
                x: {
                  grid: { display: false },
                  ticks: { color: chartColors.muted, maxTicksLimit: 8 },
                },
                y: {
                  beginAtZero: true,
                  grid: { color: chartColors.border },
                  ticks: { color: chartColors.muted, precision: 0 },
                },
              },
            }}
            role="img"
            aria-label="24-hour API request counts by HTTP method"
          />
        </ChartPanel>
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <p>
          <Button
            variant="secondary"
            disabled={auditLogsQuery.isFetching || auditMetricsQuery.isFetching}
            onClick={() => {
              if (!auditPreviewRequested) setAuditPreviewRequested(true);
              else void auditLogsQuery.refetch();
              void auditMetricsQuery.refetch();
            }}
          >
            Refresh audit preview
          </Button>
        </p>
        <ActionQueuePanel
          title="Recent security and system audit events"
          description="Metadata only: route template, time, method, result, and security flag. Actor IDs, descriptions, target references, IP hashes, and correlation IDs are omitted."
          items={auditRows}
          columns={auditColumns}
          loading={auditPreviewRequested && auditLogsQuery.isPending}
          emptyTitle={!auditPreviewRequested
            ? 'Audit preview not loaded'
            : auditLogsQuery.error
              ? 'Audit-log preview unavailable'
              : 'No audit events recorded'}
          emptyDescription={auditLogsQuery.error?.message ||
            (auditPreviewRequested
              ? 'Metadata will appear here when the authorized audit-log endpoint returns events.'
              : 'Use Refresh audit preview to request audit-log metadata.')}
        />
        {auditLogsQuery.error && (
          <Alert tone="danger" title="Audit-log preview unavailable" role="alert">
            {auditLogsQuery.error.message || 'The authorized audit-log endpoint could not be loaded.'}
          </Alert>
        )}
      </DashboardGridItem>
    </div>
  );

  const departmentTabs = [
    { id: 'executive', label: 'Executive', content: directorateContent },
    {
      id: 'academics',
      label: 'Academics',
      content: (
        <div className={styles.contentGrid}>
          <PreviewMetricsCard
            title="Academics preview"
            description="Aggregated application and registration counts only; applicant-level personal data is not requested."
            loading={workflowLoading}
            error={workflowQuery.error}
            metrics={workflow ? [
              { label: 'Tutor applications pending', value: workflow.tutorApplicationsPending },
              { label: 'Total registrations', value: workflow.totalRegistrations },
            ] : []}
          />
        </div>
      ),
    },
    {
      id: 'operations',
      label: 'Operations',
      content: (
        <div className={styles.contentGrid}>
          <PreviewMetricsCard
            title="Operations preview"
                description="Server-aggregated 24-hour session-log SLA, renewal counts, and workflow status; no welfare fields are read."
                loading={workflowLoading || sessionComplianceQuery.isPending || renewalSummaryQuery.isPending}
                error={workflowQuery.error || sessionComplianceQuery.error || renewalSummaryQuery.error}
            metrics={[
              ...(workflow ? [{
                label: 'Late session logs awaiting verification',
                value: workflow.lateSessionLogsAwaitingVerification,
              }, {
                label: 'Failed enrollment jobs',
                value: workflow.enrollmentJobsFailed,
              }] : []),
              {
                label: '24h session-log SLA',
                value: sessionCompliance ? sessionSlaValue : sessionComplianceQuery.error ? 'Unavailable' : 'Loading',
              },
              {
                label: 'Renewals due in 3–8 days',
                value: renewals?.renewalsDue8DaysCount ?? (renewalSummaryQuery.error ? 'Unavailable' : 'Loading'),
              },
              {
                label: 'Renewals due in 0–2 days',
                value: renewals?.renewalsDue2DaysCount ?? (renewalSummaryQuery.error ? 'Unavailable' : 'Loading'),
              },
              {
                label: 'Lapsed / unscheduled',
                value: renewals
                  ? `${renewals.lapsedCount} / ${renewals.unscheduledRenewalCount}`
                  : renewalSummaryQuery.error
                    ? 'Unavailable'
                    : 'Loading',
              },
            ]}
          />
              <DashboardGridItem span={12}>
                <ChartPanel
                  title="Scheduled-session throughput"
                  insight="Server-aggregated expected occurrences compared with on-time, late, and missing-after-24-hour-grace counts for the last 30 SAST days."
                  chartType="bar"
                  loading={sessionComplianceQuery.isPending}
                  hasData={(sessionCompliance?.expectedSessionsCount || 0) > 0}
                  emptyTitle={sessionComplianceQuery.error ? 'Session throughput unavailable' : 'No sessions scheduled yet'}
                  emptyDescription={sessionComplianceQuery.error?.message || 'No completed scheduled occurrences were found in this SAST range.'}
                  seriesLabels={['Expected', 'On time', 'Late', 'Missing after 24 hours']}
                >
                  <Bar
                    data={{
                      labels: ['Expected', 'On time', 'Late', 'Missing after 24 hours'],
                      datasets: [{
                        label: 'Last 30 SAST days',
                        data: [
                          sessionCompliance?.expectedSessionsCount ?? 0,
                          sessionCompliance?.onTimeCount ?? 0,
                          sessionCompliance?.lateCount ?? 0,
                          sessionCompliance?.missingCount ?? 0,
                        ],
                        backgroundColor: chartColors.primary,
                        borderColor: chartColors.primary,
                        borderWidth: 1,
                      }],
                    }}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: {
                        legend: { position: 'bottom', labels: { color: chartColors.text } },
                      },
                      scales: {
                        x: { ticks: { color: chartColors.muted }, grid: { display: false } },
                        y: {
                          beginAtZero: true,
                          ticks: { color: chartColors.muted, precision: 0 },
                          grid: { color: chartColors.border },
                        },
                      },
                    }}
                    role="img"
                    aria-label="Expected, on-time, late, and missing-after-24-hours scheduled sessions."
                  />
                </ChartPanel>
              </DashboardGridItem>
        </div>
      ),
    },
    {
      id: 'wellness',
      label: 'Social & Welfare',
      content: (
        <div className={styles.contentGrid}>
          <DashboardGridItem span={12}>
            <DashboardPendingState
              title="Wellness detail is private to its directorate"
              description="The welfare-pulse endpoint is restricted to wellness_welfare. No welfare-pulse request is made, and no confidential notes or pulse details are included in this preview."
            />
          </DashboardGridItem>
        </div>
      ),
    },
    {
      id: 'finance',
      label: 'Finance',
      content: (
        <div className={styles.contentGrid}>
          <PreviewMetricsCard
            title="Finance preview"
            description={`${period} authorized finance summary; amounts are read-only.`}
            loading={periodLoading}
            error={periodError}
            metrics={finance ? [
              { label: 'Gross active billing', value: formatZar(finance.grossActiveBilling) },
              { label: 'Company commission revenue', value: formatZar(finance.companyCommissionRevenue) },
              { label: 'Missing proof count', value: finance.missingProofCount },
              { label: 'Monthly close state', value: finance.isClosed ? 'Closed' : 'Open' },
            ] : []}
          />
          <PreviewMetricsCard
            title={`${year} annual finance preview`}
            description="Annual totals come from the existing finance annual endpoint."
            loading={annualQuery.isPending}
            error={annualQuery.error}
            metrics={annualQuery.data ? [
              { label: 'Gross billing', value: formatZar(annualQuery.data.grossBilling) },
              { label: 'Company commission', value: formatZar(annualQuery.data.companyCommissionRevenue) },
              { label: 'Net profit', value: formatZar(annualQuery.data.netProfit) },
            ] : []}
          />
        </div>
      ),
    },
    {
      id: 'marketing',
      label: 'Marketing',
      content: (
        <div className={styles.contentGrid}>
          <PreviewMetricsCard
            title="Marketing preview"
            description="Current active-paid subscriptions, annual planning targets, and all-time paid registrations are separate aggregate measures."
            loading={marketingLoading}
            error={marketingQuery.error}
            metrics={marketing ? [
              { label: 'Active paid subscriptions (total)', value: marketing.activePaidTotal },
              { label: 'Active paid HS / University', value: `${marketing.activePaidHsCount} / ${marketing.activePaidUniCount}` },
              { label: '2027 annual Base Case HS / University target', value: `${BUSINESS_PLAN_2027.scenarios.base.highSchoolSubjectMonths} / ${BUSINESS_PLAN_2027.scenarios.base.universityModuleMonths}` },
              { label: 'All-time paid registrations', value: marketing.paidRegistrations },
              { label: 'Total registrations', value: marketing.totalRegistrations },
              { label: 'New this month', value: marketing.newRegistrationsThisMonth },
              { label: 'High School registrations', value: marketing.highSchoolRegistrations },
              { label: 'University registrations', value: marketing.universityRegistrations },
            ] : []}
          />
          <DashboardGridItem span={12}>
            <ChartPanel
              title="Current active-paid subscription split"
              insight="Current HS and University active paid assignments; not all-time paid registrations or annual subject/module-month totals."
              chartType="bar"
              loading={marketingLoading}
              hasData={Boolean(marketing)}
              emptyTitle={marketingQuery.error ? 'Active-paid split unavailable' : 'Active-paid split unavailable'}
              emptyDescription={marketingQuery.error?.message || 'The Marketing aggregate has not returned active-paid counts.'}
              seriesLabels={['Active paid subscriptions']}
            >
              <Bar
                data={{
                  labels: ['High School', 'University'],
                  datasets: [{
                    label: 'Current active paid',
                    data: [
                      marketing?.activePaidHsCount ?? 0,
                      marketing?.activePaidUniCount ?? 0,
                    ],
                    backgroundColor: [chartColors.success, chartColors.info],
                    borderColor: [chartColors.success, chartColors.info],
                    borderWidth: 1,
                  }],
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: {
                    legend: { position: 'bottom', labels: { color: chartColors.text } },
                  },
                  scales: {
                    x: { ticks: { color: chartColors.muted }, grid: { display: false } },
                    y: {
                      beginAtZero: true,
                      ticks: { color: chartColors.muted, precision: 0 },
                      grid: { color: chartColors.border },
                    },
                  },
                }}
                role="img"
                aria-label="Current active-paid subscriptions split between High School and University."
              />
            </ChartPanel>
          </DashboardGridItem>
        </div>
      ),
    },
  ];

  const exportColumnsAreSafe = exportOptions?.columns.every((column) => !column.pii);

  return (
    <DashboardShell
      currentUser={currentUser}
      roleLabel="Supa Director"
      title="Supa Director Dashboard"
      titleId="supa-director-dashboard-title"
      description={`Welcome, ${formatTeamAccountName(currentUser) || 'Supa Director'}. Portfolio data is limited to authorized aggregate and audit metadata.`}
      period={period}
      periodOptions={periodOptions}
      onPeriodChange={(event) => setPeriod(event.target.value)}
      exportOptions={exportColumnsAreSafe ? exportOptions : undefined}
    >
      <Alert
        tone="info"
        title={`Read-only preview: ${currentDepartment?.label || 'Directorate'}`}
      >
        You remain signed in as Supa Director; this switcher does not impersonate a director or enable that directorate’s write actions. The Social &amp; Welfare preview intentionally excludes welfare-pulse data.
      </Alert>
      <div id="directorate-preview" className={styles.tabHost}>
        <DashboardErrorBoundary
          title="Directorate preview unavailable"
          message="This preview could not be rendered. Other dashboard panels remain available."
        >
          <Tabs
            tabs={departmentTabs}
            activeTab={activeDepartment}
            onChange={setActiveDepartment}
            ariaLabel="Read-only directorate previews"
          />
        </DashboardErrorBoundary>
      </div>
    </DashboardShell>
  );
}
