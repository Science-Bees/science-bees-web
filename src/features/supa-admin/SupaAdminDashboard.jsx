import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Line } from 'react-chartjs-2';
import {
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { formatTeamAccountName, getAuditMetrics24h } from '@entities/team-account';
import styles from './SupaAdminDashboard.module.css';

ChartJS.register(CategoryScale, Legend, LinearScale, LineElement, PointElement, Tooltip);

const METHODS = [
  { key: 'get', label: 'GET', color: '#06B6D4' },
  { key: 'post', label: 'POST', color: '#10B981' },
  { key: 'patch', label: 'PATCH', color: '#6366F1' },
  { key: 'put', label: 'PUT', color: '#3B82F6' },
  { key: 'delete', label: 'DELETE', color: '#F43F5E' },
];

export default function SupaAdminDashboard({ currentUser }) {
  const metricsQuery = useQuery({
    queryKey: ['audit-metrics-24h'],
    queryFn: ({ signal }) => getAuditMetrics24h({ signal }),
    refetchInterval: 60_000,
    retry: false,
  });
  const chartData = useMemo(() => {
    const buckets = metricsQuery.data?.buckets ?? [];
    return {
      labels: buckets.map((bucket) => new Date(bucket.hourUtc).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })),
      datasets: METHODS.map((method) => ({
        label: method.label,
        data: buckets.map((bucket) => bucket[method.key] ?? 0),
        borderColor: method.color,
        backgroundColor: method.color,
        pointRadius: 2,
        pointHoverRadius: 5,
        borderWidth: 2,
        tension: 0.3,
      })),
    };
  }, [metricsQuery.data]);
  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { position: 'bottom' },
    },
    scales: {
      x: { grid: { display: false }, ticks: { maxTicksLimit: 8 } },
      y: { beginAtZero: true, ticks: { precision: 0 } },
    },
  };
  const securityAlerts = metricsQuery.data?.securityAlerts ?? [];

  return (
    <section className={styles.dashboard} aria-labelledby="dashboard-title">
      <div className={styles.heading}>
        <div>
          <p className={styles.kicker}>Supa Admin</p>
          <h2 id="dashboard-title">Dashboard</h2>
        </div>
      </div>

      <div className={styles.emptyState}>
        <div className={styles.emptyIcon} aria-hidden="true">SB</div>
        <h3>Welcome, {formatTeamAccountName(currentUser) || 'Supa Admin'}</h3>
        <p>Your dashboard workspace is ready.</p>
      </div>

      {securityAlerts.length > 0 && (
        <aside className={styles.securityAlert} role="alert">
          <div>
            <p className={styles.alertKicker}>Security alert</p>
            <h3>Repeated failed login attempts detected</h3>
            <p>
              {securityAlerts.length} client IP fingerprint{securityAlerts.length === 1 ? '' : 's'}
              {' '}exceeded 100 failed logins in the past 24 hours.
            </p>
          </div>
          <ul>
            {securityAlerts.map((alert) => (
              <li key={alert.clientIpHash}>
                <code>{alert.clientIpHash.slice(0, 16)}…</code>
                <span>{alert.failedAttempts} attempts</span>
              </li>
            ))}
          </ul>
        </aside>
      )}

      <article className={styles.chartCard}>
        <div className={styles.chartHeading}>
          <div>
            <p className={styles.chartKicker}>System activity</p>
            <h3>24-Hour API Activity by HTTP Method</h3>
          </div>
          {metricsQuery.isFetching && <span className={styles.refreshing}>Updating…</span>}
        </div>
        {metricsQuery.error ? (
          <p className={styles.error} role="alert">
            {metricsQuery.error.message || 'API activity metrics could not be loaded.'}
          </p>
        ) : metricsQuery.isPending ? (
          <p className={styles.chartState}>Loading API activity…</p>
        ) : (
          <div className={styles.chartFrame}>
            <Line
              data={chartData}
              options={chartOptions}
              role="img"
              aria-label="24-hour API request counts by HTTP method"
            />
          </div>
        )}
      </article>
    </section>
  );
}
