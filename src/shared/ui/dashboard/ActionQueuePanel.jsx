import { Card, DataTable, EmptyState, StatusBadge } from '@shared/ui';
import styles from './Dashboard.module.css';

const STATUS_TONES = {
  complete: 'success',
  completed: 'success',
  overdue: 'danger',
  blocked: 'danger',
  pending: 'warning',
  inprogress: 'info',
  review: 'info',
};

function getStatusTone(status) {
  const normalized = String(status || '').toLowerCase().replace(/[\s_-]/g, '');
  return STATUS_TONES[normalized] || 'neutral';
}

function isInternalHref(href) {
  return typeof href === 'string' && href.startsWith('/') && !href.startsWith('//');
}

export default function ActionQueuePanel({
  title,
  description,
  items = [],
  loading = false,
  columns,
  emptyTitle = 'No actions waiting',
  emptyDescription = 'Items that need attention will appear here.',
}) {
  const queueColumns = columns || [
    {
      key: 'title',
      header: 'Action',
      render: (value, row) => isInternalHref(row.href)
        ? <a className={styles.queueLink} href={row.href}>{value}</a>
        : value,
    },
    {
      key: 'status',
      header: 'Status',
      render: (value) => <StatusBadge status={getStatusTone(value)}>{value || 'Unknown'}</StatusBadge>,
    },
  ];

  return (
    <Card as="section" title={title} subtitle={description}>
      <DataTable
        label={`${title} action queue`}
        columns={queueColumns}
        rows={items}
        loading={loading}
        emptyState={(
          <EmptyState title={emptyTitle} description={emptyDescription} />
        )}
      />
    </Card>
  );
}
