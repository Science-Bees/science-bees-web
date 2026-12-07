import { useEffect, useState } from 'react';
import { getAnalyticsOverview } from '../../entities/session-log/api/analytics.js';

export default function AnalyticsBottleneckBadges() {
  const [overview, setOverview] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    getAnalyticsOverview(controller.signal)
      .then(setOverview)
      .catch((loadError) => {
        if (!controller.signal.aborted) setError(loadError.message);
      });
    return () => controller.abort();
  }, []);

  if (!overview && !error) return null;
  if (error) {
    return <p className="portal-form-error" role="status">Analytics bottlenecks unavailable: {error}</p>;
  }

  const lowSeatGroups = overview.groupViability.filter((group) => group.belowMinimumSeatCount).length;
  return (
    <div className="portal-card" aria-label="Live workflow bottlenecks">
      <p className="portal-kpi-label">Live workflow bottlenecks</p>
      <div className="tutor-action-group">
        <span className="badge badge-registered">
          {overview.funnel.overdueUnpaidRegistrations} unpaid registrations &gt; 48h
        </span>
        <span className="badge badge-registered">
          {overview.funnel.applicationsStuckUnderReview} applications under review &gt; 72h
        </span>
        <span className="badge badge-purple">
          {lowSeatGroups} active groups below 3 seats
        </span>
      </div>
    </div>
  );
}
