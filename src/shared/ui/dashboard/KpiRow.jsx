import { Alert, KpiCard } from '@shared/ui';
import styles from './Dashboard.module.css';

const KPI_STATUSES = new Set(['success', 'warning', 'danger', 'info', 'neutral']);

export default function KpiRow({ items = [] }) {
  if (!Array.isArray(items) || items.length < 3 || items.length > 5) {
    return (
      <Alert tone="danger" title="KPI row configuration is invalid" role="alert">
        A dashboard KPI row must contain three to five cards.
      </Alert>
    );
  }

  return (
    <div
      className={styles.kpiRow}
      role="group"
      aria-label="Dashboard key performance indicators"
    >
      {items.map((item) => (
        <KpiCard
          key={item.id || item.label}
          label={item.label}
          value={item.value}
          delta={item.delta || `Target: ${item.target ?? 'not set'}`}
          status={KPI_STATUSES.has(item.status) ? item.status : 'neutral'}
          loading={item.loading}
        />
      ))}
    </div>
  );
}
