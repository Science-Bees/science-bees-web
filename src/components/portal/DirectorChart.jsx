import { lazy, Suspense } from 'react';

const DirectorChartContent = lazy(() => import('./DirectorChartContent'));

export default function DirectorChart(props) {
  return (
    <Suspense
      fallback={
        <article className="portal-card portal-chart-card">
          <h3 className="portal-section-title">{props.title}</h3>
          <p className="portal-muted">Preparing chart…</p>
        </article>
      }
    >
      <DirectorChartContent {...props} />
    </Suspense>
  );
}
