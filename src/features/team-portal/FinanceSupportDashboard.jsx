import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  getFinanceRenewalFollowUps,
  getFinanceSupportSummary,
} from '@entities/support';
import {
  Alert,
  Button,
  Card,
  DashboardGridItem,
  DashboardPendingState,
  DashboardShell,
  DataTable,
  EmptyState,
  KpiRow,
  StatusBadge,
} from '@shared/ui';
import styles from './FinanceSupportDashboard.module.css';

const RENEWAL_PAGE_SIZE = 25;

function isFinanceSupportUser(currentUser) {
  return currentUser?.role === 'supporting_role' &&
    currentUser?.department?.trim().toLowerCase() === 'finance';
}

export default function FinanceSupportDashboard({ currentUser }) {
  const isAuthorized = isFinanceSupportUser(currentUser);
  const [renewalPage, setRenewalPage] = useState(1);
  const summary = useQuery({
    queryKey: ['support-dashboard-summary', 'finance'],
    queryFn: ({ signal }) => getFinanceSupportSummary(signal),
    enabled: isAuthorized,
    retry: false,
  });
  const renewals = useQuery({
    queryKey: ['support-dashboard-renewals', 'finance', renewalPage],
    queryFn: ({ signal }) => getFinanceRenewalFollowUps({
      page: renewalPage,
      pageSize: RENEWAL_PAGE_SIZE,
      signal,
    }),
    enabled: isAuthorized,
    refetchOnWindowFocus: false,
    retry: false,
  });

  if (!isAuthorized) {
    return (
      <Alert tone="danger" title="Finance support dashboard access denied" role="alert">
        This read-only dashboard is limited to supporting_role accounts assigned to Finance.
      </Alert>
    );
  }

  return (
    <DashboardShell
      currentUser={currentUser}
      roleLabel="Financial Officer Support"
      title="Finance Assistant Dashboard"
      titleId="finance-support-dashboard-title"
      description="Prepare bookkeeping follow-ups without payment approval, payout sign-off, or access to sensitive banking and identity data."
    >
      <DashboardGridItem span={12}>
        <KpiRow
          items={[
            {
              id: 'pending-pops',
              label: 'Registrations Awaiting Finance Check',
              value: summary.data
                ? summary.data.registrationsAwaitingFinanceCheck
                : 'Pending',
              delta: summary.data
                ? 'Count only; based on unfinalized registrations with no completed Finance check. This does not claim that a proof was submitted.'
                : summary.error?.message || 'Loading the Finance-support-scoped count-only summary.',
              status: summary.data ? 'neutral' : 'warning',
              loading: summary.isPending,
            },
            {
              id: 'unpaid-invoices',
              label: 'Invoices Unpaid / Overdue',
              value: 'Pending',
              delta: 'No supporting_role-scoped read-only invoice status endpoint is available.',
              status: 'warning',
            },
            {
              id: 'missing-session-logs',
              label: 'Missing Session Logs (Last 30 Days)',
              value: summary.data ? summary.data.missingSessionCount : 'Pending',
              delta: summary.data
                ? `${summary.data.missingSessionCount} missing after the 24-hour grace period out of ${summary.data.expectedSessionsCount} expected sessions; count only.`
                : summary.error?.message || 'Loading the Finance-support-scoped compliance count.',
              status: summary.data ? 'info' : 'warning',
              loading: summary.isPending,
            },
            {
              id: 'renewals-due',
              label: 'Active Subscriptions Due in 3–8 / 0–2 Days',
              value: summary.data
                ? `${summary.data.renewalsDue8DaysCount} / ${summary.data.renewalsDue2DaysCount}`
                : 'Pending',
              delta: summary.data
                ? `${summary.data.activeSubscriptionsCount} active subscriptions; ${summary.data.lapsedCount} lapsed and ${summary.data.unscheduledRenewalCount} unscheduled.`
                : summary.error?.message || 'Loading the Finance-support-scoped renewal counts.',
              status: summary.data ? 'info' : 'warning',
              loading: summary.isPending,
            },
          ]}
        />
      </DashboardGridItem>

      <DashboardGridItem span={6}>
        <Card
          as="section"
          title="Reconciliation prep queue"
          subtitle="Masked renewal references and status metadata; no payment, payout, or bank details"
        >
          <DataTable
            label="Finance Support masked renewal reconciliation queue"
            columns={[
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
                render: (value) => (
                  <StatusBadge status={value === 'Lapsed' ? 'danger' : 'info'}>
                    {value}
                  </StatusBadge>
                ),
              },
            ]}
            rows={renewals.data?.items || []}
            loading={renewals.isPending}
            emptyState={(
              <EmptyState
                title={renewals.error ? 'Renewal reconciliation queue unavailable' : 'No due renewal records'}
                description={renewals.error?.message || 'No subscriptions due in the next 8 days or already lapsed were returned.'}
              />
            )}
          />
          {renewals.data?.totalCount > RENEWAL_PAGE_SIZE && (
            <div className={styles.queueControls}>
              <Button
                variant="secondary"
                disabled={renewalPage <= 1 || renewals.isFetching}
                onClick={() => setRenewalPage((page) => Math.max(1, page - 1))}
              >
                Previous
              </Button>
              <span>Page {renewals.data.page} · {renewals.data.totalCount} renewal records</span>
              <Button
                variant="secondary"
                disabled={!renewals.data.hasNextPage || renewals.isFetching}
                onClick={() => setRenewalPage((page) => page + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </Card>
      </DashboardGridItem>

      <DashboardGridItem span={6}>
        <Card
          as="section"
          title="Payment status follow-up list"
          subtitle="Status-only follow-up with no payment-finalization actions"
        >
          <DashboardPendingState
            title="Payment follow-up data is not available"
            description="No supporting_role-scoped payment-status read endpoint exists. No student/payment records or follow-up statuses are inferred."
          />
        </Card>
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <Card
          as="section"
          title="Backend access gaps"
          subtitle="Phase 1 count-only routes are live; payment-status and invoice workflow detail remain restricted."
        >
          <ul className={styles.gapList}>
            <li>
              Payout, bank, salary, payment-proof, and invoice actions remain restricted; this dashboard displays aggregate log counts only.
            </li>
            <li>
              <code>GET /api/support/finance/summary</code> and <code>GET /api/support/finance/renewals/due</code> — count-only renewal/compliance metrics and masked renewal references.
            </li>
            <li>
              Payment status follow-up rows remain pending; no raw payment proof, account number, or student identity is returned.
            </li>
          </ul>
          <p className={styles.gapNote}>
            Proposed routes should enforce the Finance department claim and support-role scope server-side, omit bank/identity/payroll fields, and provide no mutation actions.
          </p>
        </Card>
      </DashboardGridItem>
    </DashboardShell>
  );
}
