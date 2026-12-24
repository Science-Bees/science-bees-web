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
import {
  getAnnualFinancialSummary,
  getFinancePeriodPack,
  getFinanceReadiness,
  getFinancialSummary,
  getPayouts,
} from '@entities/finance';
import { getRegistrationPaymentReview } from '@entities/registration';
import { getBankDetailChangeRequests } from '@entities/team-account';
import {
  ActionQueuePanel,
  Alert,
  Button,
  Card,
  ChecklistPanel,
  ChartPanel,
  DashboardGridItem,
  DashboardPendingState,
  DashboardShell,
  DataTable,
  EmptyState,
  KpiRow,
  StatusBadge,
  Tabs,
  getChartTokens,
} from '@shared/ui';
import { BUSINESS_PLAN_2027, formatZar } from '@shared/config';
import styles from './FinancialOfficerDashboard.module.css';

ChartJS.register(
  BarElement,
  CategoryScale,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
);

const SCENARIOS = [
  { id: 'conservative', label: 'Conservative · 60%' },
  { id: 'base', label: 'Base · 100%' },
  { id: 'optimistic', label: 'Optimistic · 150%' },
];

const EMPTY_ARRAY = [];

function currentPeriod() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function getPeriodOptions(period) {
  const [year, month] = period.split('-').map(Number);
  return Array.from({ length: 12 }, (_, index) => {
    const date = new Date(year, month - 1 - index, 1);
    const value = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    return {
      value,
      label: new Intl.DateTimeFormat('en-ZA', {
        month: 'long',
        year: 'numeric',
        timeZone: 'Africa/Johannesburg',
      }).format(date),
    };
  });
}

function statusTone(status) {
  const normalized = String(status || '').toLowerCase();
  if (['pass', 'confirmed', 'paid', 'complete', 'approved', 'valid'].includes(normalized)) {
    return 'success';
  }
  if (['fail', 'expired', 'declined', 'blocked', 'forfeit'].includes(normalized)) {
    return 'danger';
  }
  if (['warning', 'pending', 'missing', 'not exposed'].includes(normalized)) return 'warning';
  return 'neutral';
}

function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function navigateLink(label, onNavigateView, view) {
  return (
    <a
      href="/team"
      className={styles.drilldown}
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

function getStatutoryStatus(readiness, code) {
  const statutoryItem = readiness?.checklist?.find((item) => item.code === 'STATUTORY_DOCUMENTS');
  const details = statutoryItem?.details || [];
  const relevantDetail = details.find((detail) => detail.toLowerCase().startsWith(code.toLowerCase()));
  if (!statutoryItem) return { status: 'pending', detail: 'No statutory status returned.' };
  if (!relevantDetail) return { status: statutoryItem.status === 'pass' ? 'pass' : 'pending', detail: '' };
  return {
    status: /expired/i.test(relevantDetail) ? 'fail' : 'warning',
    detail: relevantDetail,
  };
}

export default function FinancialOfficerDashboard({ currentUser, onNavigateView }) {
  const [period, setPeriod] = useState(currentPeriod);
  const [activeScenario, setActiveScenario] = useState('base');
  const [exportError, setExportError] = useState('');
  const isFinancialOfficer = currentUser?.role === 'financial_officer';
  const isSupaDirector = currentUser?.role === 'supa_director';
  const hasAccess = isFinancialOfficer || isSupaDirector;
  const isReadOnly = isSupaDirector;
  const periodOptions = useMemo(() => getPeriodOptions(period), [period]);
  const year = Number(period.slice(0, 4));

  const financeQuery = useQuery({
    queryKey: ['finance-summary', period],
    queryFn: ({ signal }) => getFinancialSummary(period, signal),
    enabled: hasAccess,
    retry: false,
  });
  const readinessQuery = useQuery({
    queryKey: ['finance-readiness', period],
    queryFn: ({ signal }) => getFinanceReadiness(period, signal),
    enabled: hasAccess,
    retry: false,
  });
  const annualQuery = useQuery({
    queryKey: ['finance-annual', year],
    queryFn: ({ signal }) => getAnnualFinancialSummary(year, signal),
    enabled: hasAccess,
    retry: false,
  });
  const payoutsQuery = useQuery({
    queryKey: ['finance-payouts', period],
    queryFn: ({ signal }) => getPayouts(period, signal),
    enabled: hasAccess,
    retry: false,
  });
  const paymentReviewQuery = useQuery({
    queryKey: ['registration-payment-review'],
    queryFn: ({ signal }) => getRegistrationPaymentReview(signal),
    enabled: hasAccess,
    refetchInterval: 30000,
    retry: false,
  });
  const bankRequestsQuery = useQuery({
    queryKey: ['bank-detail-change-requests'],
    queryFn: ({ signal }) => getBankDetailChangeRequests(signal),
    enabled: hasAccess,
    refetchInterval: 30000,
    retry: false,
  });

  const finance = financeQuery.data;
  const readiness = readinessQuery.data;
  const payouts = payoutsQuery.data || EMPTY_ARRAY;
  const paymentReviews = paymentReviewQuery.data || EMPTY_ARRAY;
  const bankRequests = bankRequestsQuery.data || EMPTY_ARRAY;
  const pendingPaymentReviews = paymentReviews.filter((item) =>
    item.financePaymentStatus !== 'Confirmed' ||
    item.operationsProofStatus !== 'Confirmed'
  );
  const pendingPaymentTotal = pendingPaymentReviews.reduce(
    (total, item) => total + Number(item.totalAmount || 0),
    0,
  );
  const openBankRequests = bankRequests.filter((item) => item.status === 'Pending');
  const ownOpenBankRequests = openBankRequests.filter((item) =>
    item.requesterTeamAccountId === currentUser?.id
  );
  const missingPayoutEvidenceIds = new Set(
    readiness?.checklist?.find((item) => item.code === 'TUTOR_PAYOUTS_VERIFIED')?.details || [],
  );
  const payoutEvidenceCheck = readiness?.checklist?.find((item) => item.code === 'TUTOR_PAYOUTS_VERIFIED');
  const scenario = BUSINESS_PLAN_2027.scenarios[activeScenario];
  const chartColors = getChartTokens();
  const actualAllocationAlerts = readiness?.allocationAlerts || EMPTY_ARRAY;
  const annualMonths = annualQuery.data?.months || EMPTY_ARRAY;
  const hasAnnualRevenue = annualMonths.some((item) => [
    item.ledgerIncome,
    item.hsRevenueZar,
    item.uniRevenueZar,
  ].some((value) => value != null && Number.isFinite(Number(value))));
  const payoutBreakdownRows = useMemo(() => {
    const totalsByStatus = new Map();
    payouts.forEach((payout) => {
      const label = String(payout.status || 'Unknown');
      const key = label.toLowerCase();
      const current = totalsByStatus.get(key) || {
        id: key,
        status: label,
        count: 0,
        net: 0,
        gross: 0,
        grossKnown: true,
        adjustment: 0,
        forfeit: 0,
        forfeitKnown: true,
      };
      current.count += 1;
      current.net += Number(payout.netPayoutZar ?? payout.amount);
      if (payout.grossPayoutZar == null) current.grossKnown = false;
      else current.gross += Number(payout.grossPayoutZar);
      current.adjustment += Number(payout.adjustmentZar || 0);
      if (payout.forfeitZar == null) current.forfeitKnown = false;
      else current.forfeit += Number(payout.forfeitZar);
      totalsByStatus.set(key, current);
    });
    return Array.from(totalsByStatus.values()).map((item) => ({
      ...item,
      gross: item.grossKnown ? item.gross : null,
      forfeit: item.forfeitKnown ? item.forfeit : null,
    }));
  }, [payouts]);

  if (!hasAccess) {
    return (
      <DashboardPendingState
        title="Financial Officer access is required"
        description="This finance dashboard is restricted to the Financial Officer role."
      />
    );
  }

  const revenueSplitData = {
    labels: ['Tutor contractor share', 'Company pool'],
    datasets: [
      {
        label: `${period} actual`,
        data: [
          Number(finance?.tutorContractorPool || 0),
          Number(finance?.companyCommissionRevenue || 0),
        ],
        backgroundColor: [chartColors.primary, chartColors.info],
        borderColor: [chartColors.primary, chartColors.info],
        borderWidth: 1,
      },
      {
        label: `${scenario.capacityPercent}% 2027 target · monthly average`,
        data: [scenario.tutorPayout / 12, scenario.companyPool / 12],
        backgroundColor: [chartColors.success, chartColors.warning],
        borderColor: [chartColors.success, chartColors.warning],
        borderWidth: 1,
      },
    ],
  };
  const revenueSplitOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'bottom', labels: { color: chartColors.text } },
      tooltip: {
        callbacks: {
          label: (context) => `${context.dataset.label}: ${formatZar(context.parsed.y)}`,
        },
      },
    },
    scales: {
      x: { ticks: { color: chartColors.muted }, grid: { display: false } },
      y: {
        beginAtZero: true,
        ticks: { color: chartColors.muted, callback: (value) => formatZar(value) },
        grid: { color: chartColors.border },
      },
    },
  };

  const allocations = actualAllocationAlerts.map((item) => ({
    label: item.categoryCode,
    actual: Number(item.actualAmountZar),
    target: (scenario.companyPool / 12) * Number(item.targetPct) / 100,
    targetPercent: Number(item.targetPct),
  }));
  const allocationData = {
    labels: allocations.map((item) => item.label),
    datasets: [
      {
        label: `${period} actual allocation`,
        data: allocations.map((item) => item.actual),
        backgroundColor: chartColors.primary,
        borderColor: chartColors.primary,
      },
      {
        label: `${scenario.capacityPercent}% 2027 target`,
        data: allocations.map((item) => item.target),
        backgroundColor: chartColors.warning,
        borderColor: chartColors.warning,
      },
    ],
  };
  const allocationOptions = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'bottom', labels: { color: chartColors.text } },
      tooltip: {
        callbacks: {
          label: (context) => `${context.dataset.label}: ${formatZar(context.parsed.x)}`,
        },
      },
    },
    scales: {
      x: {
        beginAtZero: true,
        ticks: { color: chartColors.muted, callback: (value) => formatZar(value) },
        grid: { color: chartColors.border },
      },
      y: { ticks: { color: chartColors.muted }, grid: { display: false } },
    },
  };

  const revenueTrendData = {
    labels: annualMonths.map((item) => item.period),
    datasets: [
      {
        label: `${year} HS gross active billing`,
        data: annualMonths.map((item) => (
          item.hsRevenueZar == null ? null : Number(item.hsRevenueZar)
        )),
        borderColor: chartColors.success,
        backgroundColor: chartColors.success,
        borderWidth: 2,
        pointRadius: 2,
        tension: 0.2,
      },
      {
        label: `${year} University gross active billing`,
        data: annualMonths.map((item) => (
          item.uniRevenueZar == null ? null : Number(item.uniRevenueZar)
        )),
        borderColor: chartColors.info,
        backgroundColor: chartColors.info,
        borderWidth: 2,
        pointRadius: 2,
        tension: 0.2,
      },
      {
        label: `${year} collected revenue · actual`,
        data: annualMonths.map((item) => (
          item.ledgerIncome == null ? null : Number(item.ledgerIncome)
        )),
        borderColor: chartColors.primary,
        backgroundColor: chartColors.primary,
        borderWidth: 2,
        pointRadius: 2,
        tension: 0.2,
      },
      {
        label: `2027 ${scenario.capacityPercent}% target · dashed`,
        data: annualMonths.map(() => scenario.revenue / 12),
        borderColor: chartColors.warning,
        backgroundColor: chartColors.warning,
        borderDash: [7, 5],
        pointRadius: 0,
        borderWidth: 2,
      },
    ],
  };
  const revenueTrendOptions = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { position: 'bottom', labels: { color: chartColors.text } },
      tooltip: {
        callbacks: {
          label: (context) => `${context.dataset.label}: ${formatZar(context.parsed.y)}`,
        },
      },
    },
    scales: {
      x: { ticks: { color: chartColors.muted }, grid: { display: false } },
      y: {
        beginAtZero: true,
        ticks: { color: chartColors.muted, callback: (value) => formatZar(value) },
        grid: { color: chartColors.border },
      },
    },
  };

  const scenarioTabs = SCENARIOS.map((item) => ({
    ...item,
    content: (
      <div className={styles.chartGrid}>
        <ChartPanel
          title="Revenue split"
          insight="Actual monthly tutor and company shares are compared with the selected 2027 scenario’s annual projection divided into monthly averages."
          chartType="bar"
          loading={financeQuery.isPending}
          hasData={Boolean(finance)}
          emptyTitle={financeQuery.error ? 'Revenue split unavailable' : 'No finance summary'}
          emptyDescription={financeQuery.error?.message || 'Revenue data is not available for this period.'}
          seriesLabels={[
            `${period} actual`,
            `${item.label} 2027 monthly target`,
          ]}
        >
          <Bar data={revenueSplitData} options={revenueSplitOptions} role="img" aria-label="Actual revenue split compared with the selected 2027 scenario" />
        </ChartPanel>
        <ChartPanel
          title="Company-pool allocation"
          insight="The selected 2027 target pool is split using the readiness endpoint’s allocation percentages; actual ledger allocations remain separate."
          chartType="bar"
          loading={readinessQuery.isPending}
          hasData={allocations.length > 0}
          emptyTitle={readinessQuery.error ? 'Allocation data unavailable' : 'No pool allocation data'}
          emptyDescription={readinessQuery.error?.message || 'The readiness endpoint returned no actual allocation categories for this period.'}
          seriesLabels={[
            `${period} actual ledger allocation`,
            `${item.label} target allocation`,
          ]}
        >
          <Bar data={allocationData} options={allocationOptions} role="img" aria-label="Horizontal comparison of actual and target company-pool allocation amounts" />
        </ChartPanel>
      </div>
    ),
  }));

  const payoutColumns = [
    { key: 'tutor', header: 'Tutor' },
    {
      key: 'sessions',
      header: 'Verified / expected · missing',
      render: (_, payout) => payout.sessionsExpected == null
        ? <StatusBadge status="neutral">Not recorded</StatusBadge>
        : `${payout.sessionsVerified ?? 0} / ${payout.sessionsExpected} · ${payout.sessionsMissing ?? 0}`,
    },
    {
      key: 'evidence',
      header: 'Log / override evidence',
      render: (_, payout) => {
        if (readinessQuery.isPending || readinessQuery.error || !payoutEvidenceCheck) {
          return <StatusBadge status="warning">Evidence unavailable</StatusBadge>;
        }
        const missing = missingPayoutEvidenceIds.has(payout.id);
        const label = missing
          ? 'No verified log or override'
          : 'Verified log or override';
        return <StatusBadge status={statusTone(missing ? 'missing' : 'pass')}>{label}</StatusBadge>;
      },
    },
    {
      key: 'grossPay',
      header: 'Gross payout',
      numeric: true,
      render: (amount) => amount == null ? 'Not recorded' : formatZar(amount),
    },
    {
      key: 'adjustment',
      header: 'Adjustment / forfeit',
      render: (_, payout) => (
        <span>
          {payout.adjustmentZar == null ? 'Not recorded' : formatZar(payout.adjustmentZar)}
          {' / '}
          {payout.forfeitZar == null ? 'Not recorded' : formatZar(payout.forfeitZar)}
          {payout.overrideReason && <StatusBadge status="warning">Override recorded</StatusBadge>}
        </span>
      ),
    },
    {
      key: 'amount',
      header: 'Net payout amount',
      numeric: true,
      render: (_, payout) => formatZar(payout.netPayoutZar ?? payout.amount),
    },
    {
      key: 'status',
      header: 'Status',
      render: (status) => <StatusBadge status={statusTone(status)}>{status}</StatusBadge>,
    },
  ];
  const payoutRows = payouts
    .filter((payout) => payout.tutorAccountId)
    .map((payout) => ({ ...payout, tutor: payout.staffName }));

  const paymentColumns = [
    {
      key: 'registration',
      header: 'Payment review',
      render: (_, _row, index) => `Pending payment review ${index + 1}`,
    },
    {
      key: 'amount',
      header: 'Amount',
      numeric: true,
      render: (amount) => formatZar(amount),
    },
    {
      key: 'finance',
      header: 'Finance check',
      render: (_, item) => <StatusBadge status={statusTone(item.financePaymentStatus)}>{item.financePaymentStatus}</StatusBadge>,
    },
    {
      key: 'operations',
      header: 'Operations check',
      render: (_, item) => <StatusBadge status={statusTone(item.operationsProofStatus)}>{item.operationsProofStatus}</StatusBadge>,
    },
    {
      key: 'action',
      header: '',
      render: () => navigateLink('Review', onNavigateView, 'payment-verification'),
    },
  ];
  const paymentRows = pendingPaymentReviews.map((item) => ({
    ...item,
    registration: item.id,
    amount: item.totalAmount,
    finance: item.financePaymentStatus,
    operations: item.operationsProofStatus,
    action: '',
  }));

  const bankColumns = [
    {
      key: 'request',
      header: 'Request',
      render: (_, _row, index) => `Bank change request ${index + 1}`,
    },
    {
      key: 'requestedAtUtc',
      header: 'Requested',
      render: (value) => value
        ? new Intl.DateTimeFormat('en-ZA', {
          dateStyle: 'medium',
          timeZone: 'Africa/Johannesburg',
        }).format(new Date(value))
        : '—',
    },
    {
      key: 'selfAction',
      header: 'Review note',
      render: (_, request) => request.requesterTeamAccountId === currentUser?.id
        ? <StatusBadge status="warning">Self-approval blocked</StatusBadge>
        : <StatusBadge status="info">Reviewer action required</StatusBadge>,
    },
    {
      key: 'action',
      header: '',
      render: () => navigateLink('Open queue', onNavigateView, 'bank-change-requests'),
    },
  ];
  const bankRows = openBankRequests.map((item) => ({ ...item, request: item.id, action: '' }));

  const readinessItems = (readiness?.checklist || []).map((item) => ({
    id: item.code,
    label: item.label,
    complete: item.status === 'pass',
    description: [
      item.status.toUpperCase(),
      ...(item.missingProofCount > 0 ? [`${item.missingProofCount} missing proof(s)`] : []),
      ...(['PRICING_ALIGNMENT', 'STATUTORY_DOCUMENTS'].includes(item.code)
        ? item.details || []
        : (item.details?.length ? [`${item.details.length} item(s) require attention`] : [])),
    ].join(' · '),
  }));
  const statutoryItems = [
    { code: 'TCS_PIN', label: 'SARS Tax Compliance Status PIN' },
    { code: 'CSD_SUMMARY', label: 'CSD MAAA Number' },
    { code: 'BUSINESS_BANK_LETTER', label: 'Stamped business bank letter' },
  ].map(({ code, label }) => {
    const result = getStatutoryStatus(readiness, code);
    return {
      id: code,
      label,
      complete: result.status === 'pass',
      description: result.detail || result.status.toUpperCase(),
    };
  });

  const exportPeriodPack = async (format) => {
    setExportError('');
    try {
      const pack = await getFinancePeriodPack(period, format);
      if (format === 'csv') {
        downloadBlob(`science-bees-period-pack-${period}.csv`, pack);
      } else {
        downloadBlob(
          `science-bees-period-pack-${period}.json`,
          new Blob([JSON.stringify(pack, null, 2)], { type: 'application/json' }),
        );
      }
    } catch (error) {
      setExportError(error.message || `The ${format.toUpperCase()} Period Pack could not be exported.`);
    }
  };

  return (
    <DashboardShell
      currentUser={currentUser}
      roleLabel={isReadOnly ? 'Supa Director · read-only' : 'Financial Officer'}
      title="Financial Officer Dashboard"
      titleId="financial-officer-dashboard-title"
      description="Period revenue, tutor contractor payouts, payment verification and statutory close readiness."
      period={period}
      periodOptions={periodOptions}
      onPeriodChange={(event) => setPeriod(event.target.value)}
    >
      {isReadOnly && (
        <DashboardGridItem span={12}>
          <Alert tone="info" title="Read-only finance preview">
            You remain signed in as Supa Director. Finance actions remain governed by their existing role checks.
          </Alert>
        </DashboardGridItem>
      )}
      <DashboardGridItem span={12}>
        <KpiRow
          items={[
            {
              id: 'collected-revenue',
              label: 'Collected Revenue (MTD)',
              value: finance ? formatZar(finance.ledgerIncome) : 'Unavailable',
              delta: 'Recorded income transactions in the finance ledger; active billing is reported separately.',
              status: finance ? 'success' : financeQuery.error ? 'danger' : 'neutral',
              loading: financeQuery.isPending,
            },
            {
              id: 'pending-pop',
              label: 'Pending PoP Verification',
              value: paymentReviewQuery.data
                ? `${formatZar(pendingPaymentTotal)} · ${pendingPaymentReviews.length}`
                : 'Unavailable',
              delta: 'Finance and Operations checks must both be completed.',
              status: paymentReviewQuery.error ? 'danger' : pendingPaymentReviews.length ? 'warning' : 'success',
              loading: paymentReviewQuery.isPending,
            },
            {
              id: 'tutor-payouts',
              label: 'Projected Tutor Payouts (85%)',
              value: finance
                ? formatZar(Number(finance.grossActiveBilling) * BUSINESS_PLAN_2027.tutorSharePercent / 100)
                : 'Unavailable',
              delta: `Planning estimate at 85%; payouts are due by the ${BUSINESS_PLAN_2027.serviceLevels.payoutDayOfMonth}th.`,
              status: finance ? 'info' : financeQuery.error ? 'danger' : 'neutral',
              loading: financeQuery.isPending,
            },
            {
              id: 'company-pool',
              label: 'Net Company Pool',
              value: finance ? formatZar(finance.companyCommissionRevenue) : 'Unavailable',
              delta: finance
                ? `Live commission; 15% 2027 target estimate: ${formatZar(Number(finance.grossActiveBilling) * BUSINESS_PLAN_2027.companyPoolPercent / 100)}.`
                : 'Live commission from active subscriptions for the selected period.',
              status: finance ? 'success' : financeQuery.error ? 'danger' : 'neutral',
              loading: financeQuery.isPending,
            },
            {
              id: 'bank-change-requests',
              label: 'Open Bank-Detail Change Requests',
              value: bankRequestsQuery.data ? String(openBankRequests.length) : 'Unavailable',
              delta: ownOpenBankRequests.length
                ? `${ownOpenBankRequests.length} request(s) are yours; self-approval is blocked.`
                : 'Reviewers cannot approve their own request.',
              status: bankRequestsQuery.error ? 'danger' : openBankRequests.length ? 'warning' : 'success',
              loading: bankRequestsQuery.isPending,
            },
          ]}
        />
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        {(financeQuery.error || readinessQuery.error || annualQuery.error ||
          payoutsQuery.error || paymentReviewQuery.error || bankRequestsQuery.error) && (
          <div className={styles.errors} role="alert">
            {financeQuery.error && <Alert tone="danger" title="Finance summary unavailable">{financeQuery.error.message}</Alert>}
            {readinessQuery.error && <Alert tone="danger" title="Finance readiness unavailable">{readinessQuery.error.message}</Alert>}
            {annualQuery.error && <Alert tone="danger" title="Annual revenue data unavailable">{annualQuery.error.message}</Alert>}
            {payoutsQuery.error && <Alert tone="danger" title="Payout batch unavailable">{payoutsQuery.error.message}</Alert>}
            {paymentReviewQuery.error && <Alert tone="danger" title="Payment review queue unavailable">{paymentReviewQuery.error.message}</Alert>}
            {bankRequestsQuery.error && <Alert tone="danger" title="Bank-change queue unavailable">{bankRequestsQuery.error.message}</Alert>}
          </div>
        )}
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <Card
          as="section"
          title="Revenue split and company-pool allocation"
          subtitle="Compare period finance values with a 2027 planning scenario; scenario targets are projections, not live figures."
        >
          <Tabs
            tabs={scenarioTabs}
            activeTab={activeScenario}
            onChange={setActiveScenario}
            ariaLabel="2027 finance planning scenarios"
          />
        </Card>
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <ChartPanel
          title="Monthly gross active billing by division & collected cash"
          insight="HS and University gross active billing are server-aggregated; collected cash is the separate ledger-income series."
          chartType="line"
          loading={annualQuery.isPending}
          hasData={hasAnnualRevenue}
          emptyTitle={annualQuery.error ? 'Revenue trend unavailable' : 'No annual revenue history'}
          emptyDescription={annualQuery.error?.message || `No gross active billing snapshots are available for ${year}.`}
          seriesLabels={[
            `${year} HS gross active billing`,
            `${year} University gross active billing`,
            `${year} recorded ledger income · solid actual`,
            `2027 ${scenario.capacityPercent}% monthly average target · dashed`,
          ]}
        >
          <Line
            data={revenueTrendData}
            options={revenueTrendOptions}
            role="img"
            aria-label="Monthly High School and University gross active billing and collected ledger cash compared with the selected 2027 target."
          />
        </ChartPanel>
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <Card
          as="section"
          title="HS vs University billing and active-subscription split"
          subtitle="Gross active billing is not collected cash; counts reflect the saved active-subscription snapshot for each month."
        >
          <DataTable
            label="Monthly revenue and active-subscription split by division"
            columns={[
              { key: 'period', header: 'Period' },
              {
                key: 'hsRevenueZar',
                header: 'HS gross active billing (ZAR)',
                numeric: true,
                render: (amount) => amount == null ? 'Not recorded' : formatZar(amount),
              },
              {
                key: 'hsActiveCount',
                header: 'HS active subscriptions',
                numeric: true,
                render: (count) => count == null ? 'Not recorded' : count,
              },
              {
                key: 'uniRevenueZar',
                header: 'University gross active billing (ZAR)',
                numeric: true,
                render: (amount) => amount == null ? 'Not recorded' : formatZar(amount),
              },
              {
                key: 'uniActiveCount',
                header: 'University active subscriptions',
                numeric: true,
                render: (count) => count == null ? 'Not recorded' : count,
              },
              {
                key: 'ledgerIncome',
                header: 'Collected ledger cash (ZAR)',
                numeric: true,
                render: (amount) => amount == null ? 'Not recorded' : formatZar(amount),
              },
            ]}
            rows={annualMonths}
            rowKey="period"
            loading={annualQuery.isPending}
            emptyState={(
              <EmptyState
                title={annualQuery.error ? 'Division split unavailable' : 'No monthly split snapshots'}
                description={annualQuery.error?.message || `No division revenue and subscription snapshots are available for ${year}.`}
              />
            )}
          />
        </Card>
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <Card
          as="section"
          title="Payout batch breakdown"
          subtitle="Live payout records grouped by status with recorded gross, adjustment, forfeiture, net, and session-count breakdowns."
        >
          <DataTable
            label="Tutor payout breakdown by status"
            columns={[
              {
                key: 'status',
                header: 'Payout status',
                render: (status) => (
                  <StatusBadge status={statusTone(status)}>{status}</StatusBadge>
                ),
              },
              { key: 'count', header: 'Records', numeric: true },
              {
                key: 'gross',
                header: 'Gross (ZAR)',
                numeric: true,
                render: (amount) => amount == null ? 'Not fully recorded' : formatZar(amount),
              },
              {
                key: 'adjustment',
                header: 'Adjustments (ZAR)',
                numeric: true,
                render: (amount) => formatZar(amount),
              },
              {
                key: 'forfeit',
                header: 'Forfeitures (ZAR)',
                numeric: true,
                render: (amount) => amount == null ? 'Not fully recorded' : formatZar(amount),
              },
              {
                key: 'net',
                header: 'Net payout (ZAR)',
                numeric: true,
                render: (amount) => formatZar(amount),
              },
            ]}
            rows={payoutBreakdownRows}
            loading={payoutsQuery.isPending}
            loadingRows={3}
            rowKey="id"
            emptyState={(
              <EmptyState
                title={payoutsQuery.error ? 'Payout breakdown unavailable' : 'No payout records'}
                description={payoutsQuery.error?.message || `No payout records are available for ${period}.`}
              />
            )}
          />
        </Card>
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <ActionQueuePanel
          title="Payout batch readiness"
          description="Tutor payouts include server-recorded expected, verified, and missing session counts; legacy records may remain unknown where no schedule denominator exists."
          items={payoutRows}
          columns={payoutColumns}
          loading={payoutsQuery.isPending || readinessQuery.isPending}
          emptyTitle={payoutsQuery.error ? 'Payout batch unavailable' : 'No tutor payout records'}
          emptyDescription={payoutsQuery.error?.message || `No generated tutor payouts are available for ${period}.`}
        />
        <div className={styles.panelLink}>
          {navigateLink('Open Finance Workspace payouts', onNavigateView, 'payouts')}
          <p>Gross, adjustment, forfeit, net, and session-count values are returned for new payout records; older schedule-unknown records remain explicitly unrecorded.</p>
        </div>
      </DashboardGridItem>

      <DashboardGridItem span={6}>
        <ActionQueuePanel
          title="Pending PoP verification"
          description="The queue uses the payment-review response id and surfaces the required Finance + Operations checks."
          items={paymentRows}
          columns={paymentColumns}
          loading={paymentReviewQuery.isPending}
          emptyTitle={paymentReviewQuery.error ? 'Payment queue unavailable' : 'No payment reviews pending'}
          emptyDescription={paymentReviewQuery.error?.message || 'Registrations awaiting either review will appear here.'}
        />
      </DashboardGridItem>
      <DashboardGridItem span={6}>
        <ActionQueuePanel
          title="Bank-detail change requests"
          description="Only request status and dates are shown; account numbers and bank details are never rendered."
          items={bankRows}
          columns={bankColumns}
          loading={bankRequestsQuery.isPending}
          emptyTitle={bankRequestsQuery.error ? 'Bank-change queue unavailable' : 'No open bank-change requests'}
          emptyDescription={bankRequestsQuery.error?.message || 'There are no requests awaiting review.'}
        />
        <p className={styles.panelNote}>
          Self-action returns 403 from the API and is blocked by the existing review page. {bankRequestsQuery.error || !bankRequestsQuery.data
            ? 'Own-request status is unavailable until the queue loads.'
            : ownOpenBankRequests.length
              ? 'Your own pending request is included in the count but cannot be approved by you.'
              : 'No own pending request was identified.'}
        </p>
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        {readiness?.checklist?.some((item) => item.code === 'PRICING_ALIGNMENT' && item.status !== 'pass') && (
          <Alert tone="warning" title="Pricing configuration drift">
            {readiness.checklist
              .find((item) => item.code === 'PRICING_ALIGNMENT')
              ?.details?.join(' ') || 'The active pricing configuration differs from runtime pricing.'}
          </Alert>
        )}
        {exportError && <Alert tone="danger" title="Period Pack export failed">{exportError}</Alert>}
        <div className={styles.readinessHeader}>
          <div>
            <h2>Statutory finance & month-close readiness</h2>
            <p>Readiness warnings come from the authorized finance-readiness endpoint.</p>
          </div>
          <div className={styles.exportActions}>
            <Button variant="secondary" disabled={readinessQuery.isPending} onClick={() => exportPeriodPack('json')}>
              Period Pack JSON
            </Button>
            <Button variant="secondary" disabled={readinessQuery.isPending} onClick={() => exportPeriodPack('csv')}>
              Period Pack CSV
            </Button>
          </div>
        </div>
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        {readinessQuery.isPending ? (
          <Card as="section" title="Finance readiness">
            <div className={styles.skeletonRows} role="status" aria-label="Loading finance readiness">
              <span /><span /><span /><span />
            </div>
          </Card>
        ) : readinessQuery.error ? (
          <EmptyState
            title="Finance readiness unavailable"
            description="Readiness checks were not returned; the dashboard will not infer statutory completion."
          />
        ) : (
          <ChecklistPanel
            title={`Finance close checklist · ${period}`}
            description="A failed or warning check remains visible until corrected or reviewed in Finance Workspace."
            items={[...statutoryItems, ...readinessItems]}
          />
        )}
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <Card as="section" title="Allocation target detail" subtitle="Actual versus target amounts use the finance-readiness allocation drift response.">
          {readinessQuery.isPending ? (
            <div className={styles.skeletonRows} role="status" aria-label="Loading allocation details"><span /><span /><span /></div>
          ) : readinessQuery.error ? (
            <EmptyState title="Allocation details unavailable" description="The finance readiness request failed." />
          ) : (
            <DataTable
              label="Company-pool allocation target detail"
              columns={[
                { key: 'categoryCode', header: 'Allocation' },
                { key: 'targetPct', header: 'Target %', numeric: true, render: (value) => `${value}%` },
                { key: 'actualPct', header: 'Actual %', numeric: true, render: (value) => `${value}%` },
                { key: 'targetAmountZar', header: 'Target amount', numeric: true, render: (value) => formatZar(value) },
                { key: 'actualAmountZar', header: 'Actual amount', numeric: true, render: (value) => formatZar(value) },
                {
                  key: 'severity',
                  header: 'Drift',
                  render: (value) => <StatusBadge status={statusTone(value)}>{value}</StatusBadge>,
                },
              ]}
              rows={actualAllocationAlerts}
              loading={false}
              emptyState={(
                <EmptyState
                  title="No allocation drift rows"
                  description="The readiness endpoint did not return posted pool-allocation categories for this period."
                />
              )}
            />
          )}
        </Card>
      </DashboardGridItem>
    </DashboardShell>
  );
}
