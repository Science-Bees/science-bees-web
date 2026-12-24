import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getAuditLogs } from '@entities/team-account';
import { Alert, DataTable, EmptyState, StatusBadge, Tabs } from '@shared/ui';
import styles from './SystemAuditLogs.module.css';

const CATEGORIES = [
  { value: 'all', label: 'All Logs' },
  { value: 'auth', label: 'Auth & Login' },
  { value: 'team', label: 'Team & Staff' },
  { value: 'finance', label: 'Finance' },
  { value: 'academics', label: 'Academics' },
  { value: 'security', label: 'Security Alerts' },
];

const PAGE_SIZES = [15, 25, 50, 100];
const AUDIT_COLUMNS = [
  {
    key: 'occurredAtUtc',
    header: 'Time',
    numeric: true,
    render: (value) => formatTimestamp(value),
  },
  {
    key: 'description',
    header: 'Event',
    render: (value) => <span className={styles.description}>{value}</span>,
  },
  {
    key: 'actorRoles',
    header: 'Actor',
    render: (value) => value?.join(', ') || 'Anonymous',
  },
  {
    key: 'httpMethod',
    header: 'Method',
    render: (value) => {
      const tone = value === 'GET' ? 'info' : value === 'POST' ? 'success' : 'neutral';
      return <StatusBadge status={tone}>{value}</StatusBadge>;
    },
  },
  {
    key: 'statusCode',
    header: 'Status',
    numeric: true,
    render: (value) => (
      <StatusBadge status={value >= 400 ? 'danger' : 'success'}>{value}</StatusBadge>
    ),
  },
  {
    key: 'isSecurityFlagged',
    header: 'Security',
    render: (value) => value
      ? <StatusBadge status="danger">Security flag</StatusBadge>
      : <StatusBadge status="neutral">No flag</StatusBadge>,
  },
];

function formatTimestamp(value) {
  return new Date(value).toLocaleString();
}

export default function SystemAuditLogs() {
  const [category, setCategory] = useState('all');
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(15);
  const query = useQuery({
    queryKey: ['system-audit-logs', category, pageIndex, pageSize],
    queryFn: ({ signal }) => getAuditLogs({
      page: pageIndex + 1,
      pageSize,
      category,
      signal,
    }),
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const page = query.data;
  const totalCount = page?.totalCount ?? 0;
  const pageCount = Math.ceil(totalCount / pageSize);

  const selectCategory = (nextCategory) => {
    setCategory(nextCategory);
    setPageIndex(0);
  };

  const auditContent = (
    <>
      {query.error && (
        <Alert tone="danger" title="Audit logs could not be loaded." role="alert">
          {query.error.message}
        </Alert>
      )}

      <div className={styles.tableCard}>
        <DataTable
          columns={AUDIT_COLUMNS}
          rows={page?.items ?? []}
          rowKey={(row, index) => row.id ?? `${row.occurredAtUtc}-${index}`}
          loading={query.isPending}
          loadingRows={5}
          stickyHeader
          className={styles.tableWrap}
          label="System audit events"
          emptyState={
            <EmptyState
              title="No audit events recorded"
              description="Events for this category will appear here when available."
            />
          }
        />
        <div className={styles.pagination}>
          <div className={styles.pageSize}>
            <label htmlFor="audit-page-size">Rows per page</label>
            <select
              id="audit-page-size"
              value={pageSize}
              onChange={(event) => {
                setPageSize(Number(event.target.value));
                setPageIndex(0);
              }}
            >
              {PAGE_SIZES.map((size) => <option key={size} value={size}>{size}</option>)}
            </select>
          </div>
          <span>
            {totalCount} events
            {query.isFetching && !query.isPending ? ' · Updating…' : ''}
          </span>
          <div className={styles.pageControls}>
            <button
              type="button"
              onClick={() => setPageIndex((current) => Math.max(0, current - 1))}
              disabled={pageIndex === 0 || query.isFetching}
            >
              Previous
            </button>
            <span>Page {pageIndex + 1} of {Math.max(1, pageCount)}</span>
            <button
              type="button"
              onClick={() => setPageIndex((current) => current + 1)}
              disabled={pageIndex + 1 >= pageCount || query.isFetching}
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </>
  );
  const tabs = CATEGORIES.map((item) => ({
    id: item.value,
    label: item.label,
    content: auditContent,
  }));

  return (
    <section className={styles.section} aria-labelledby="system-audit-logs-title">
      <header className={styles.heading}>
        <div>
          <p className={styles.kicker}>Team Operations</p>
          <h2 id="system-audit-logs-title">System Audit Logs</h2>
        </div>
      </header>

      <Tabs
        tabs={tabs}
        activeTab={category}
        onChange={selectCategory}
        ariaLabel="Audit log categories"
      />
    </section>
  );
}
