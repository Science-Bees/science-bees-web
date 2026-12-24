import { Alert, Card, EmptyState, Skeleton } from '@shared/ui';
import DashboardErrorBoundary from './DashboardErrorBoundary.jsx';
import styles from './Dashboard.module.css';

const ALLOWED_CHART_TYPES = new Set(['area', 'bar', 'line', 'mixed', 'stacked-bar']);

export default function ChartPanel({
  title,
  insight,
  chartType = 'bar',
  seriesLabels = [],
  loading = false,
  hasData = true,
  emptyTitle = 'No chart data yet',
  emptyDescription = 'There is no data available for this chart in the selected period.',
  children,
}) {
  if (typeof insight !== 'string' || insight.trim().length === 0) {
    return (
      <Alert tone="danger" title="Chart insight is required" role="alert">
        Add a concise, one-sentence insight below the chart title.
      </Alert>
    );
  }

  if (!ALLOWED_CHART_TYPES.has(chartType)) {
    return (
      <Alert tone="danger" title="Unsupported chart type" role="alert">
        Use a bar, line, area, stacked-bar, or mixed chart. Pie and doughnut charts are not supported.
      </Alert>
    );
  }

  return (
    <Card as="section" title={title} subtitle={insight}>
      <div
        className={styles.chartContainer}
        role="group"
        aria-label={`${title} chart`}
        aria-description={`${insight}${seriesLabels.length ? ` Series: ${seriesLabels.join('; ')}.` : ''}`}
        aria-busy={loading}
      >
        {loading ? (
          <div className={styles.chartSkeleton} role="status" aria-label={`Loading ${title}`}>
            <Skeleton width="100%" height="100%" />
          </div>
        ) : !hasData ? (
          <EmptyState title={emptyTitle} description={emptyDescription} />
        ) : (
          <DashboardErrorBoundary
            title="Chart unavailable"
            message="This chart could not be rendered. Other dashboard sections remain available."
          >
            <div className={styles.chartContent} data-chart-type={chartType}>
              {children}
            </div>
          </DashboardErrorBoundary>
        )}
      </div>
      {seriesLabels.length > 0 && (
        <ul className={styles.seriesList} aria-label={`${title} chart series`}>
          {seriesLabels.map((label, index) => (
            <li key={`${label}-${index}`}>{label}</li>
          ))}
        </ul>
      )}
    </Card>
  );
}
