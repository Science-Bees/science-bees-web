import { useQuery } from '@tanstack/react-query';
import { getMarketingRegistrationSummary } from '@entities/registration';
import { BUSINESS_PLAN_2027, formatZar } from '@shared/config';
import {
  ActionQueuePanel,
  Alert,
  Card,
  ChartPanel,
  ChecklistPanel,
  DashboardGridItem,
  DashboardPendingState,
  DashboardShell,
  DataTable,
  EmptyState,
  KpiRow,
  Skeleton,
} from '@shared/ui';
import styles from './HeadOfMarketingDashboard.module.css';

const MARKETING_POOL_ALLOCATION = BUSINESS_PLAN_2027.poolAllocations.find(
  (allocation) => allocation.id === 'marketing-growth',
);
const EMPTY_ARRAY = [];
const SUMMARY_FIELDS = [
  'totalRegistrations',
  'newRegistrationsThisMonth',
  'highSchoolRegistrations',
  'universityRegistrations',
  'marketingOptIns',
  'paidRegistrations',
  'activePaidTotal',
  'activePaidHsCount',
  'activePaidUniCount',
  'renewalsDue8DaysCount',
  'renewalsDue2DaysCount',
  'lapsedRenewalCount',
  'unscheduledRenewalCount',
];

function isValidSummary(summary) {
  return summary &&
    SUMMARY_FIELDS.every((field) => Number.isInteger(summary[field]));
}

function getFlatPricingStatus(pricing, pricingLoading, pricingError) {
  if (pricingLoading) {
    return {
      complete: false,
      description: 'Live pricing is loading; the flat-price rule cannot be confirmed yet.',
    };
  }
  if (pricingError || !pricing || pricing.offline) {
    return {
      complete: false,
      description: 'Live pricing is unavailable; the 2027 R250/month amount remains a target, not a confirmed setting.',
    };
  }

  const unitPrice = BUSINESS_PLAN_2027.unitPrice;
  const matches = Number(pricing.hs1Subject) === unitPrice &&
    Number(pricing.hs2Subjects) === unitPrice * 2 &&
    Number(pricing.hs3PlusSubjects) === unitPrice * 3 &&
    Number(pricing.hsExtraSubjectPrice) === unitPrice &&
    Number(pricing.uniPerModule) === unitPrice &&
    pricing.discountActive !== true;

  return {
    complete: matches,
    description: matches
      ? 'Live pricing matches R250 per HS subject and Uni module per month, with bundle discounts off.'
      : 'Live pricing does not match the flat R250/month, no-bundle-discount target.',
  };
}

function getRegistrationSnapshot(summary) {
  return [
    { id: 'all', metric: 'All registrations', count: summary.totalRegistrations },
    { id: 'new-month', metric: 'New registrations this month', count: summary.newRegistrationsThisMonth },
    { id: 'hs', metric: 'High School registrations', count: summary.highSchoolRegistrations },
    { id: 'uni', metric: 'University registrations', count: summary.universityRegistrations },
    { id: 'paid', metric: 'Paid registrations (all divisions)', count: summary.paidRegistrations },
    { id: 'active-paid-total', metric: 'Active paid subscriptions', count: summary.activePaidTotal },
    { id: 'active-paid-hs', metric: 'Active paid HS subscriptions', count: summary.activePaidHsCount },
    { id: 'active-paid-uni', metric: 'Active paid University subscriptions', count: summary.activePaidUniCount },
    {
      id: 'base-hs-target',
      metric: '2027 Base Case HS annual benchmark (subject-months)',
      count: BUSINESS_PLAN_2027.scenarios.base.highSchoolSubjectMonths,
    },
    {
      id: 'base-uni-target',
      metric: '2027 Base Case University annual benchmark (module-months)',
      count: BUSINESS_PLAN_2027.scenarios.base.universityModuleMonths,
    },
    { id: 'renewals-8d', metric: 'Renewals due in 3–8 days', count: summary.renewalsDue8DaysCount },
    { id: 'renewals-2d', metric: 'Renewals due in 0–2 days', count: summary.renewalsDue2DaysCount },
    { id: 'lapsed', metric: 'Lapsed subscriptions', count: summary.lapsedRenewalCount },
    { id: 'unscheduled', metric: 'Active subscriptions without a due date', count: summary.unscheduledRenewalCount },
    { id: 'opt-ins', metric: 'Marketing opt-ins', count: summary.marketingOptIns },
  ];
}

export default function HeadOfMarketingDashboard({
  currentUser,
  onNavigateView,
  livePricing,
  pricingLoading,
  pricingError,
}) {
  const summaryQuery = useQuery({
    queryKey: ['marketing-registration-summary'],
    queryFn: async ({ signal }) => {
      const summary = await getMarketingRegistrationSummary(signal);
      if (!isValidSummary(summary)) {
        throw new Error('The API returned an invalid aggregated marketing-registration response.');
      }
      return summary;
    },
    retry: false,
  });
  const summary = summaryQuery.data;
  const snapshotRows = summary ? getRegistrationSnapshot(summary) : EMPTY_ARRAY;
  const flatPricingStatus = getFlatPricingStatus(livePricing, pricingLoading, pricingError);
  const campaignItems = [
    {
      id: 'hs-prospectus',
      label: 'High School prospectus',
      complete: false,
      description: 'No Marketing-authorized asset library or publication status is exposed.',
    },
    {
      id: 'uni-prospectus',
      label: 'University prospectus',
      complete: false,
      description: 'No Marketing-authorized asset library or publication status is exposed.',
    },
    {
      id: 'flat-pricing',
      label: 'Flat R250/month promo with no bundle discounts',
      ...flatPricingStatus,
    },
    {
      id: 'diagnostic-week',
      label: 'Back-to-School Diagnostic Week',
      complete: false,
      description: 'Campaign scheduling and delivery status are not tracked by an authorized endpoint.',
    },
    {
      id: 'uj-semester-rush',
      label: 'UJ Semester Rush',
      complete: false,
      description: 'Campaign scheduling and delivery status are not tracked by an authorized endpoint.',
    },
    {
      id: 'promo-day-approval',
      label: 'Approved marketing promo days',
      complete: false,
      description: 'The v_approved_marketing_promo_days approval view is not exposed by the current API; confirm approval before scheduling promo days.',
    },
  ];
  const dashboardErrors = [
    summaryQuery.error && ['Aggregated registration summary', summaryQuery.error],
    pricingError && ['Live pricing check', new Error(pricingError)],
  ].filter(Boolean);

  return (
    <DashboardShell
      currentUser={currentUser}
      roleLabel="Head of Marketing"
      title="Head of Marketing Dashboard"
      titleId="head-of-marketing-dashboard-title"
      description="Track authorized registration aggregates and surface growth metrics that still need lead, channel, or retention instrumentation."
    >
      {dashboardErrors.length > 0 && (
        <DashboardGridItem span={12}>
          <div className={styles.errors} role="alert">
            {dashboardErrors.map(([label, error]) => (
              <Alert key={label} tone="danger" title={`${label} unavailable`}>
                {error.message}
              </Alert>
            ))}
          </div>
        </DashboardGridItem>
      )}

      <DashboardGridItem span={12}>
        <KpiRow
          items={[
            {
              id: 'total-leads',
              label: 'Total Leads (Free Class / Diagnostic Week)',
              value: 'Pending',
              delta: 'No lead-capture or campaign-attendance endpoint/table is exposed; registrations and opt-ins are not substitutes for leads.',
              status: 'warning',
            },
            {
              id: 'free-to-paid-conversion',
              label: 'Free Hive → Paid Conversion Rate',
              value: 'Pending',
              delta: 'Requires a cohort-linked free-lead/attendance denominator and corresponding paid-registration numerator; neither is available.',
              status: 'warning',
            },
            {
              id: 'active-paid-subs',
              label: 'Active Paid Subs (HS vs Uni)',
              value: summary
                ? `${summary.activePaidHsCount} / ${summary.activePaidUniCount}`
                : summaryQuery.error
                  ? 'Unavailable'
                  : 'Loading',
              delta: summary
                ? `${summary.activePaidTotal} active paid subscriptions; HS ${summary.activePaidHsCount} / ${BUSINESS_PLAN_2027.scenarios.base.highSchoolSubjectMonths} annual Base Case subject-months and University ${summary.activePaidUniCount} / ${BUSINESS_PLAN_2027.scenarios.base.universityModuleMonths} module-months. All-time paid registrations (${summary.paidRegistrations}) are a separate count.`
                : 'The authorized marketing aggregate could not be loaded.',
              status: summaryQuery.error ? 'danger' : 'info',
              loading: summaryQuery.isPending,
            },
            {
              id: 'marketing-budget-pool',
              label: 'Marketing Budget Pool Available',
              value: 'Target formula only',
              delta: `${formatZar(MARKETING_POOL_ALLOCATION.perUnit)} per subscription-month benchmark (25% of the 15% company pool); live finance/pool data is restricted to Finance and Supa Director.`,
              status: 'info',
            },
            {
              id: 'monthly-net-growth',
              label: 'Net Monthly Growth / Churn Count',
              value: summary ? `${summary.newRegistrationsThisMonth} / ${summary.lapsedRenewalCount}` : 'Unavailable',
              delta: 'New registrations this month / lapsed active subscriptions; the aggregate does not attribute churn to an offering or campaign.',
              status: summaryQuery.error ? 'danger' : 'info',
              loading: summaryQuery.isPending,
            },
          ]}
        />
      </DashboardGridItem>

      <DashboardGridItem span={6}>
        <ChartPanel
          title="Lead-to-paid acquisition funnel"
          insight="Free leads, attendance, registration, and PoP verification are not available as a linked funnel, so no stage totals are inferred."
          chartType="bar"
          hasData={false}
          emptyTitle="Funnel tracking is not available"
          emptyDescription="The API has no lead or free-class attendance source, and Marketing cannot access payment-review records. Required stages: Free Leads → Attended → Registered → PoP Verified."
          seriesLabels={['Free Leads', 'Attended', 'Registered', 'PoP Verified']}
        />
      </DashboardGridItem>

      <DashboardGridItem span={6}>
        <ChartPanel
          title="Enrollments by channel / source"
          insight="Channel attribution is not stored in the Marketing API, so UJ Grid, TikTok, WhatsApp, referrals, Diagnostic Week, and Other have no verified counts."
          chartType="bar"
          hasData={false}
          emptyTitle="Channel attribution is pending"
          emptyDescription="No lead/channel table or source field is exposed. Source totals will appear only after an authorized attribution feed exists."
          seriesLabels={['UJ Grid', 'TikTok', 'WhatsApp', 'Referrals', 'Diagnostic Week', 'Other']}
        />
      </DashboardGridItem>

      <DashboardGridItem span={6}>
        <ChartPanel
          title="High School vs University monthly trend"
          insight="The authorized summary returns current aggregate division totals and one monthly-new total, but no division-by-month history."
          chartType="line"
          loading={summaryQuery.isPending}
          hasData={false}
          emptyTitle={summaryQuery.error ? 'Monthly trend unavailable' : 'Division trend history is not available'}
          emptyDescription={summaryQuery.error?.message || 'A monthly series split by HS and Uni requires a date-bucketed, division-aware registration endpoint.'}
          seriesLabels={['High School monthly registrations', 'University monthly registrations']}
        />
      </DashboardGridItem>

      <DashboardGridItem span={6}>
        <Card
          as="section"
          title="Authorized registration snapshot"
          subtitle="Active-paid counts are current subscriptions; all-time paid registrations and the annual Base Case planning benchmarks are separate measures."
        >
          {summaryQuery.isPending ? (
            <div className={styles.skeletonRows} role="status" aria-label="Loading registration summary">
              {[0, 1, 2, 3].map((row) => <Skeleton height="2.5rem" key={row} />)}
            </div>
          ) : summaryQuery.error ? (
            <EmptyState
              title="Registration summary unavailable"
              description="The aggregated Marketing summary could not be loaded."
            />
          ) : (
            <DataTable
              label="Aggregated marketing registration counts"
              columns={[
                { key: 'metric', header: 'Metric' },
                { key: 'count', header: 'Count', numeric: true },
              ]}
              rows={snapshotRows}
              rowKey="id"
              stickyHeader
              emptyState={(
                <EmptyState
                  title="No aggregate registration data"
                  description="The authorized summary returned no aggregate rows."
                />
              )}
            />
          )}
          <div className={styles.snapshotNote}>
            Active-paid counts require a live paid subscription with a non-demo active tutor-group assignment. The annual targets are planning benchmarks, not registration counts; unscheduled legacy renewals are kept separate.
          </div>
        </Card>
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <ActionQueuePanel
          title="Conversion bottleneck queue"
          description="Marketing has no authorized lead follow-up or unpaid-registration listing. Payment proofs and student-level records are intentionally not loaded."
          items={[]}
          loading={false}
          emptyTitle="Follow-up queue is pending"
          emptyDescription="A role-authorized lead status and registration follow-up feed is required before this queue can identify bottlenecks."
        />
      </DashboardGridItem>

      <DashboardGridItem span={6}>
        <ChecklistPanel
          title="Campaign & asset readiness"
          description="Checklist status is pending where no authorized asset/campaign tracker exists; pricing is checked against the live public pricing response."
          items={campaignItems}
        />
      </DashboardGridItem>

      <DashboardGridItem span={6}>
        <Card
          as="section"
          title="Retention / drop-off by subject or module"
          subtitle="Renewal and lapsed aggregates are available; offering-level retention and cancellation reasons are not exposed."
        >
          <DashboardPendingState
            title="Retention and drop-off are not measurable yet"
            description="Current aggregates do not identify cohort retention or cancellation by offering. Course-offering management and Finance details remain restricted for marketing_head."
          />
        </Card>
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <Card
          as="section"
          title="Existing Marketing view"
          subtitle="Open the existing registration-summary page for the same role-authorized aggregate data."
        >
          <a
            href="/team"
            className={styles.drilldown}
            onClick={(event) => {
              if (!onNavigateView) return;
              event.preventDefault();
              onNavigateView('marketing');
            }}
          >
            Open Registration Summary
          </a>
        </Card>
      </DashboardGridItem>
    </DashboardShell>
  );
}
