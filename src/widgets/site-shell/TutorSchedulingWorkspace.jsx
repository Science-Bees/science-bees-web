import { useEffect, useState } from 'react';
import { getSessionDeliveryLogs } from '../../entities/session-log/api/analytics.js';
import { MeetLinkManager } from '../../features/director-meet-pool/index.js';
import { TutorModuleAssignmentManager } from '../../features/director-catalog/index.js';
import { formatUtc } from '../../shared/lib/formatters.js';

const EMPTY = [];

export default function TutorSchedulingWorkspace({ tutors = [] }) {
  const [tab, setTab] = useState('assignments');
  const [sessionLogs, setSessionLogs] = useState(EMPTY);
  const [error, setError] = useState('');
  const [lateOnly, setLateOnly] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    getSessionDeliveryLogs(controller.signal)
      .then((logs) => {
        if (!controller.signal.aborted) setSessionLogs(logs);
      })
      .catch((loadError) => {
        if (!controller.signal.aborted) setError(loadError.message);
      });
    return () => controller.abort();
  }, []);

  const visibleLogs = sessionLogs.filter((log) => !lateOnly || log.isLateSubmission);

  return (
    <section className="portal-student-list">
      <article className="portal-card">
        <h2 className="portal-section-title">Tutor scheduling &amp; session oversight</h2>
        <p className="portal-muted">
          Assign approved tutors to active modules, manage clash-free Meet rooms, and review tutor-submitted session logs.
        </p>
        {error && <p className="portal-form-error" role="alert">{error}</p>}
        <nav className="portal-tabs" aria-label="Tutor scheduling views">
          <button type="button" className="btn portal-tab" aria-pressed={tab === 'assignments'} onClick={() => setTab('assignments')}>Tutor-to-module assignments</button>
          <button type="button" className="btn portal-tab" aria-pressed={tab === 'meet'} onClick={() => setTab('meet')}>Meet link usage</button>
          <button type="button" className="btn portal-tab" aria-pressed={tab === 'logs'} onClick={() => setTab('logs')}>Session log oversight</button>
        </nav>
      </article>

      {tab === 'assignments' && <TutorModuleAssignmentManager tutors={tutors} />}
      {tab === 'meet' && <MeetLinkManager />}
      {tab === 'logs' && (
        <article className="portal-card">
          <div className="portal-student-card">
            <div>
              <h3 className="portal-section-title">Director session logger oversight</h3>
              <p className="portal-muted">Operational fields only; confidential TutorPulse and welfare notes remain separately restricted.</p>
            </div>
            <label className="course-group-active"><input type="checkbox" checked={lateOnly} onChange={(event) => setLateOnly(event.target.checked)} /> Late submissions only</label>
          </div>
          {visibleLogs.length === 0 ? <p className="portal-muted">No session logs match this filter.</p> : (
            <div className="portal-student-list">
              {visibleLogs.map((log) => (
                <article className="portal-file-row" key={log.id}>
                  <div>
                    <strong>{log.tutorName || log.tutorId} · {log.module || 'Module unavailable'}</strong>
                    <p className="portal-muted">Session {log.sessionDate} · Ended {formatUtc(log.sessionEndUtc)} · Logged {formatUtc(log.loggedAtUtc)} · {log.attendeesCount} attendee(s)</p>
                  </div>
                  <div>
                    {log.isLateSubmission && <span className="badge badge-registered">Late &gt;24h</span>}
                    <span className={`badge ${log.isVerified ? 'badge-enrolled' : 'badge-registered'}`}>{log.isVerified ? 'Verified' : 'Awaiting verification'}</span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </article>
      )}
    </section>
  );
}
