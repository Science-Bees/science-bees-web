import { useEffect, useState } from 'react';
import { getSystemAuditLogs } from '../../entities/audit-log/api/auditLogs.js';

function formatRoles(roles) {
  return roles?.length > 0 ? roles.join(', ') : 'Unauthenticated';
}

function getStatusBadgeClass(statusCode) {
  return statusCode >= 500 ? 'badge-registered' :
    statusCode >= 400 ? 'badge-registered' :
      'badge-enrolled';
}

export default function SystemAuditLogPanel() {
  const [events, setEvents] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getSystemAuditLogs({ signal: controller.signal })
      .then((page) => {
        if (controller.signal.aborted) return;
        setEvents(page.items);
        setNextCursor(page.nextCursor);
      })
      .catch((loadError) => {
        if (!controller.signal.aborted) setError(loadError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [refreshKey]);

  const loadOlderEvents = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    setError('');
    try {
      const page = await getSystemAuditLogs({ cursor: nextCursor });
      setEvents((current) => [...current, ...page.items]);
      setNextCursor(page.nextCursor);
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoadingMore(false);
    }
  };

  const refresh = () => {
    setError('');
    setLoading(true);
    setRefreshKey((key) => key + 1);
  };

  return (
    <section className="portal-card tutor-form">
      <div className="portal-file-row">
        <div>
          <h3 className="portal-section-title">System audit trail</h3>
          <p className="portal-muted">
            State-changing API actions and security outcomes, retained for seven years.
            Request bodies, credentials, query strings, and confidential records are not logged.
          </p>
        </div>
        <button
          type="button"
          className="btn portal-quiet-button"
          disabled={loading}
          onClick={refresh}
        >
          Refresh
        </button>
      </div>
      {error && <p className="portal-form-error" role="alert">{error}</p>}
      {loading ? (
        <p className="portal-muted">Loading audit events…</p>
      ) : events.length === 0 ? (
        <p className="portal-muted">No audit events have been recorded.</p>
      ) : (
        <div className="portal-student-list">
          {events.map((event) => (
            <article className="portal-file-row" key={event.id}>
              <div>
                <strong>
                  {event.httpMethod} {event.routeTemplate}
                </strong>
                <p className="portal-muted">
                  {new Date(event.occurredAtUtc).toLocaleString('en-ZA', {
                    timeZone: 'Africa/Johannesburg',
                  })}
                  {' · '}Actor {event.actorId || 'unknown'}
                  {' · '}{formatRoles(event.actorRoles)}
                </p>
                <p className="portal-muted">{event.endpointName}</p>
                {(event.targetReferences || []).length > 0 && (
                  <p className="portal-muted">Record: {event.targetReferences.join(', ')}</p>
                )}
                <small className="portal-muted">Correlation ID: {event.correlationId}</small>
              </div>
              <span className={`badge ${getStatusBadgeClass(event.statusCode)}`}>
                HTTP {event.statusCode}
              </span>
            </article>
          ))}
        </div>
      )}
      {nextCursor && (
        <button
          type="button"
          className="btn portal-quiet-button"
          disabled={loadingMore}
          onClick={loadOlderEvents}
        >
          {loadingMore ? 'Loading…' : 'Load older events'}
        </button>
      )}
    </section>
  );
}
