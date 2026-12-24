import { EmptyState } from '@shared/ui';
import styles from './Dashboard.module.css';

export default function DashboardPendingState({
  title = 'Dashboard data is not connected yet',
  description = 'No figures are shown until an authorized dashboard data source is connected.',
}) {
  return (
    <div className={styles.pending}>
      <EmptyState title={title} description={description} />
    </div>
  );
}
