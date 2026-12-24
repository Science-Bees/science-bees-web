import { useQuery } from '@tanstack/react-query';
import { getSupportDirectorySummary } from '@entities/team-account';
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
import styles from './SupaDirectorSupportDashboard.module.css';

const GOVERNANCE_ITEMS = [
  { id: 'cipc', name: 'CIPC COR14.3 / MOI' },
  { id: 'bbbee', name: 'B-BBEE Affidavit' },
  { id: 'popia', name: 'POPIA Policy' },
  { id: 'io-registration', name: 'Information Officer / Deputy IO Registration' },
  { id: 'paia', name: 'Section 51 PAIA Manual' },
  { id: 'role-charters', name: 'Directorate Role Charters' },
];

function isExecutiveSupportUser(currentUser) {
  return currentUser?.role === 'supporting_role' &&
    currentUser?.department?.trim().toLowerCase() === 'executive';
}

export default function SupaDirectorSupportDashboard({
  currentUser,
  notifications = [],
  notificationsLoaded = false,
}) {
  const isAuthorized = isExecutiveSupportUser(currentUser);
  const safeNotifications = Array.isArray(notifications) ? notifications : [];
  const unreadCount = safeNotifications.filter((item) => !item.readAtUtc).length;
  const directory = useQuery({
    queryKey: ['support-directory-summary', 'executive'],
    queryFn: ({ signal }) => getSupportDirectorySummary(signal),
    enabled: isAuthorized,
    retry: false,
  });

  if (!isAuthorized) {
    return (
      <Alert tone="danger" title="Executive support dashboard access denied" role="alert">
        This dashboard is limited to supporting_role accounts assigned to Executive.
      </Alert>
    );
  }

  return (
    <DashboardShell
      currentUser={currentUser}
      roleLabel="Supa Director Support"
      title="Executive Admin Support"
      titleId="supa-director-support-dashboard-title"
      description="Track safe administrative follow-ups and readiness status without director-level writes, confidential files, or finance access."
    >
      <DashboardGridItem span={12}>
        <KpiRow
          items={[
            {
              id: 'pending-actions',
              label: 'Pending Non-Confidential Actions',
              value: notificationsLoaded ? unreadCount : 'Pending',
              delta: notificationsLoaded
                ? 'Unread notifications for this signed-in account only; titles and message bodies are not shown.'
                : 'Waiting for this account’s notification list; no zero count is assumed.',
              status: notificationsLoaded && unreadCount > 0 ? 'info' : 'neutral',
              loading: !notificationsLoaded,
            },
            {
              id: 'governance-completion',
              label: 'Governance Checklist Completion',
              value: 'Pending',
              delta: 'No Executive-support-scoped document status endpoint is available; completion is unverified.',
              status: 'warning',
            },
            {
              id: 'active-directory-count',
              label: 'Team Directory Active Count',
              value: directory.data ? directory.data.activeCount : 'Pending',
              delta: directory.data
                ? 'Active staff in the Executive department; personal contact, salary, banking, and address fields are not returned.'
                : 'Loading the minimal Executive-scoped directory summary; the general staff endpoint is not called.',
              status: directory.data ? 'neutral' : 'warning',
              loading: directory.isPending,
            },
            {
              id: 'meeting-items',
              label: 'Upcoming Biweekly Meeting Items',
              value: 'Pending',
              delta: 'No authorized meeting agenda or action-item endpoint exists.',
              status: 'warning',
            },
          ]}
        />
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <Card
          as="section"
          title="Document readiness tracker"
          subtitle="Status-only checklist. Pending means unverified through an authorized source; it does not mean a document is missing."
        >
          <DataTable
            label="Governance document readiness status"
            columns={[
              { key: 'name', header: 'Governance item' },
              {
                key: 'status',
                header: 'Status',
                render: (status) => (
                  <StatusBadge status="warning">{status}</StatusBadge>
                ),
              },
            ]}
            rows={GOVERNANCE_ITEMS.map((item) => ({ ...item, status: 'Pending' }))}
            rowKey="id"
          />
          <p className={styles.statusNote}>
            No confidential documents are linked or downloadable from this dashboard.
          </p>
        </Card>
      </DashboardGridItem>

      <DashboardGridItem span={6}>
        <Card
          as="section"
          title="Action-item & follow-up queue"
          subtitle="Biweekly meeting cadence"
        >
          <DashboardPendingState
            title="Meeting action items are not connected"
            description="A department-scoped meeting-items endpoint is needed to show agenda items, owners, due dates, and follow-up status. The KPI above counts only this account’s unread notifications."
          />
        </Card>
      </DashboardGridItem>

      <DashboardGridItem span={6}>
        <Card
          as="section"
          title="Scoped team directory summary"
          subtitle="Executive-scoped fields only: name, role, department, and status."
        >
          {directory.isError ? (
            <DashboardPendingState
              title="Directory data is unavailable"
              description={directory.error.message}
            />
          ) : (
            <DataTable
              label="Executive support directory"
              columns={[
                { key: 'displayName', header: 'Name' },
                { key: 'role', header: 'Role' },
                { key: 'department', header: 'Department' },
                {
                  key: 'isActive',
                  header: 'Status',
                  render: (isActive) => (
                    <StatusBadge status={isActive ? 'success' : 'neutral'}>
                      {isActive ? 'Active' : 'Inactive'}
                    </StatusBadge>
                  ),
                },
              ]}
              rows={directory.data?.items || []}
              loading={directory.isPending}
              loadingRows={4}
              rowKey="id"
              emptyState={(
                <DashboardPendingState
                  title="No Executive directory entries"
                  description="The authorized Executive-scoped directory returned no staff entries."
                />
              )}
            />
          )}
        </Card>
      </DashboardGridItem>
    </DashboardShell>
  );
}
