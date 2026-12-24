import { useQuery } from '@tanstack/react-query';
import { getMarketingSupportSummary } from '@entities/support';
import { BUSINESS_PLAN_2027 } from '@shared/config';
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
import styles from './MarketingSupportDashboard.module.css';

const CHANNELS = [
  'UJ Grid',
  'TikTok',
  'WhatsApp',
  'Referrals',
  'Diagnostic Week',
  'Other',
].map((channel) => ({
  id: channel.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
  channel,
  tally: 'Pending',
}));

const CONTENT_ITEMS = [
  {
    id: 'posters',
    item: 'Campaign posters',
    note: 'No Marketing-support content tracker is available.',
  },
  {
    id: 'reels',
    item: 'Short-form reels',
    note: 'No Marketing-support content tracker is available.',
  },
  {
    id: 'prospectus',
    item: 'High School / University prospectus updates',
    note: 'No Marketing-support content tracker is available.',
  },
  {
    id: 'flat-price',
    item: 'Flat R250/month messaging',
    note: '2027 target: R250 per HS subject or Uni module monthly, with no bundle discounts; publication status is untracked.',
  },
  {
    id: 'free-class',
    item: 'Free-class reminders',
    note: 'No Marketing-support content tracker is available.',
  },
  {
    id: 'promo-approval',
    item: 'Promo-day approval gate',
    note: 'Approval status is not exposed to Marketing support. Do not publish or schedule promo days until authorized approval is confirmed.',
  },
].map((item) => ({ ...item, status: 'Pending' }));

function isMarketingSupportUser(currentUser) {
  return currentUser?.role === 'supporting_role' &&
    currentUser?.department?.trim().toLowerCase() === 'marketing';
}

function PendingStatus() {
  return <StatusBadge status="warning">Pending</StatusBadge>;
}

export default function MarketingSupportDashboard({ currentUser }) {
  const isAuthorized = isMarketingSupportUser(currentUser);
  const summary = useQuery({
    queryKey: ['support-dashboard-summary', 'marketing'],
    queryFn: ({ signal }) => getMarketingSupportSummary(signal),
    enabled: isAuthorized,
    retry: false,
  });

  if (!isAuthorized) {
    return (
      <Alert tone="danger" title="Marketing support dashboard access denied" role="alert">
        This POPIA-minimized dashboard is limited to supporting_role accounts assigned to Marketing.
      </Alert>
    );
  }

  return (
    <DashboardShell
      currentUser={currentUser}
      roleLabel="Head of Marketing Support"
      title="Marketing Coordinator Dashboard"
      titleId="marketing-support-dashboard-title"
      description="Coordinate content and lead-support follow-ups without student-level contact details, payment records, or finance data."
    >
      <DashboardGridItem span={12}>
        <KpiRow
          items={[
            {
              id: 'open-leads',
              label: 'Open Free-Class Leads to Follow Up',
              value: 'Pending',
              delta: 'No Marketing-support-scoped lead tracking endpoint is available.',
              status: 'warning',
            },
            {
              id: 'stale-leads',
              label: 'Unconverted Leads (>7 days)',
              value: 'Pending',
              delta: 'No cohort, lead-stage, or age data is exposed to supporting_role.',
              status: 'warning',
            },
            {
              id: 'campaigns-due',
              label: 'Promo Days Pending Approval (Next 30 Days)',
              value: summary.data ? summary.data.pendingPromoDaysNext30 : 'Pending',
              delta: summary.data
                ? `${summary.data.approvedPromoDaysNext30} promo days are approved in this window. This does not represent campaign or poster readiness.`
                : summary.error?.message || 'Loading the Marketing-support-scoped approval counts.',
              status: summary.data ? 'neutral' : 'warning',
              loading: summary.isPending,
            },
            {
              id: 'active-paid-subscriptions',
              label: 'Active Paid Subscriptions (HS / University)',
              value: summary.data
                ? `${summary.data.activePaidHsCount} / ${summary.data.activePaidUniCount}`
                : 'Pending',
              delta: summary.data
                ? `${summary.data.activePaidTotal} current active-paid subscriptions; ${summary.data.paidRegistrations} all-time paid registrations are reported separately. 2027 Base Case annual benchmarks: ${BUSINESS_PLAN_2027.scenarios.base.highSchoolSubjectMonths} HS / ${BUSINESS_PLAN_2027.scenarios.base.universityModuleMonths} University subscription-months.`
                : summary.error?.message || 'Loading the Marketing-support-scoped active-paid aggregate.',
              status: summary.data ? 'info' : 'warning',
              loading: summary.isPending,
            },
            {
              id: 'referral-inquiries',
              label: 'Referral Inquiries Count',
              value: 'Pending',
              delta: 'Referral source and inquiry tracking are not available.',
              status: 'warning',
            },
          ]}
        />
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <Card
          as="section"
          title="Lead nurture follow-up queue"
          subtitle="Would show stage, channel, and age only; no learner contact, payment, or identity details"
        >
          <DashboardPendingState
            title="Lead follow-up data is not available"
            description="No Marketing-support-authorized lead endpoint exists. Registration lists and payment-verification data are not requested or repurposed as lead records."
          />
        </Card>
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <Card
          as="section"
          title="Campaign & content production checklist"
          subtitle="Pending means publication/completion has not been verified through an authorized content tracker."
        >
          <DataTable
            label="Marketing content readiness statuses"
            columns={[
              { key: 'item', header: 'Content / approval item' },
              {
                key: 'status',
                header: 'Status',
                render: () => <PendingStatus />,
              },
              { key: 'note', header: 'Verification note' },
            ]}
            rows={CONTENT_ITEMS}
            rowKey="id"
          />
          <p className={styles.approvalNote}>
            The scoped summary returns only approved and pending promo-day counts for the next 30 days; it does not expose campaign notes, promo content, learner data, or channel attribution. Treat the approval gate as required before promo days go live.
          </p>
        </Card>
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <Card
          as="section"
          title="Channel source tally"
          subtitle="Channel categories are listed for future aggregate counts; Pending is not a zero count."
        >
          <DataTable
            label="Marketing channel tally status"
            columns={[
              { key: 'channel', header: 'Channel' },
              {
                key: 'tally',
                header: 'Tally',
                render: () => <PendingStatus />,
              },
            ]}
            rows={CHANNELS}
            rowKey="id"
          />
        </Card>
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <Card
          as="section"
          title="Backend access gaps"
          subtitle="Lead, source attribution, and campaign-asset trackers are not present in the current schema."
        >
          <ul className={styles.gapList}>
            <li>
              <code>GET /api/support/marketing/summary</code> — live registration aggregates and approved/pending promo-day counts only.
            </li>
            <li>
              Free-class leads, conversion ages, referral inquiries, and channel attribution need approved lead/source-tracking tables.
            </li>
            <li>
              Campaign posters, reels, and prospectus publication status need a content-readiness tracker; no assets or learner contact details are returned.
            </li>
          </ul>
          <p className={styles.gapNote}>
            Proposed endpoints should enforce the Marketing department and supporting_role server-side and return no learner contact or payment data.
          </p>
        </Card>
      </DashboardGridItem>
    </DashboardShell>
  );
}
