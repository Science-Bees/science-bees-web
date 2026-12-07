import { useCallback, useEffect, useState } from 'react';
import { getManagedCourseOfferings } from '../../../services/registrations';
import { getSessionDeliveryLogs } from '../../../services/analytics';
import {
  createMeetLink,
  createTutorAssignment,
  deleteTutorAssignment,
  getMeetLinks,
  getTutorAssignments,
  setMeetLinkStatus,
  updateMeetLink,
} from '../../../services/tutorScheduling';

const EMPTY = [];

function formatUtc(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : `${date.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
}

export default function TutorSchedulingWorkspace({ tutors = [] }) {
  const [tab, setTab] = useState('assignments');
  const [assignments, setAssignments] = useState(EMPTY);
  const [offerings, setOfferings] = useState(EMPTY);
  const [meetLinks, setMeetLinks] = useState(EMPTY);
  const [sessionLogs, setSessionLogs] = useState(EMPTY);
  const [tutorId, setTutorId] = useState('');
  const [offeringId, setOfferingId] = useState('');
  const [linkForm, setLinkForm] = useState({ label: '', meetUrl: '', notes: '' });
  const [editingLinkId, setEditingLinkId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [lateOnly, setLateOnly] = useState(false);

  const load = useCallback(async (signal) => {
    const [nextAssignments, nextOfferings, nextLinks, nextLogs] = await Promise.all([
      getTutorAssignments(signal),
      getManagedCourseOfferings(signal),
      getMeetLinks(signal),
      getSessionDeliveryLogs(signal),
    ]);
    if (!signal.aborted) {
      setAssignments(nextAssignments);
      setOfferings(nextOfferings);
      setMeetLinks(nextLinks);
      setSessionLogs(nextLogs);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      getTutorAssignments(controller.signal),
      getManagedCourseOfferings(controller.signal),
      getMeetLinks(controller.signal),
      getSessionDeliveryLogs(controller.signal),
    ]).then(([nextAssignments, nextOfferings, nextLinks, nextLogs]) => {
      if (controller.signal.aborted) return;
      setAssignments(nextAssignments);
      setOfferings(nextOfferings);
      setMeetLinks(nextLinks);
      setSessionLogs(nextLogs);
    }).catch((loadError) => {
      if (!controller.signal.aborted) setError(loadError.message);
    });
    return () => controller.abort();
  }, []);

  const refresh = async () => {
    await load(new AbortController().signal);
  };

  const assignTutor = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await createTutorAssignment({ tutorAccountId: tutorId, courseOfferingId: offeringId });
      setMessage('Tutor assigned to the module.');
      await refresh();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  };

  const removeAssignment = async (assignment) => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await deleteTutorAssignment(assignment.id);
      setMessage('Tutor module assignment removed.');
      await refresh();
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setBusy(false);
    }
  };

  const saveLink = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      if (editingLinkId) {
        await updateMeetLink(editingLinkId, linkForm);
        setMessage('Google Meet link updated.');
      } else {
        await createMeetLink(linkForm);
        setMessage('Google Meet link added.');
      }
      setEditingLinkId('');
      setLinkForm({ label: '', meetUrl: '', notes: '' });
      await refresh();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  };

  const toggleLink = async (link) => {
    setBusy(true);
    setError('');
    try {
      await setMeetLinkStatus(link.id, !link.isActive);
      await refresh();
    } catch (statusError) {
      setError(statusError.message);
    } finally {
      setBusy(false);
    }
  };

  const visibleLogs = sessionLogs.filter((log) => !lateOnly || log.isLateSubmission);
  const activeTutors = tutors.filter((tutor) => tutor.role === 'tutor');
  const activeOfferings = offerings.filter((offering) => offering.isActive);

  return (
    <section className="portal-student-list">
      <article className="portal-card">
        <h2 className="portal-section-title">Tutor scheduling &amp; session oversight</h2>
        <p className="portal-muted">
          Assign approved tutors to active modules, manage clash-free Meet rooms, and review tutor-submitted session logs.
        </p>
        {error && <p className="portal-form-error" role="alert">{error}</p>}
        {message && <p className="portal-form-message" role="status">{message}</p>}
        <nav className="portal-tabs" aria-label="Tutor scheduling views">
          <button type="button" className="btn portal-tab" aria-pressed={tab === 'assignments'} onClick={() => setTab('assignments')}>Tutor-to-module assignments</button>
          <button type="button" className="btn portal-tab" aria-pressed={tab === 'meet'} onClick={() => setTab('meet')}>Meet link usage</button>
          <button type="button" className="btn portal-tab" aria-pressed={tab === 'logs'} onClick={() => setTab('logs')}>Session log oversight</button>
        </nav>
      </article>

      {tab === 'assignments' && (
        <article className="portal-card">
          <h3 className="portal-section-title">Assign tutors to modules</h3>
          <form className="course-group-fields" onSubmit={assignTutor}>
            <label>
              <span>Vetted tutor</span>
              <select required value={tutorId} onChange={(event) => setTutorId(event.target.value)}>
                <option value="">Select a tutor</option>
                {activeTutors.map((tutor) => <option key={tutor.id} value={tutor.id}>{tutor.name} · {tutor.email}</option>)}
              </select>
            </label>
            <label>
              <span>Active module</span>
              <select required value={offeringId} onChange={(event) => setOfferingId(event.target.value)}>
                <option value="">Select a module</option>
                {activeOfferings.map((offering) => <option key={offering.id} value={offering.id}>{offering.code} · {offering.name} · {offering.termType || offering.term} {offering.academicYear}</option>)}
              </select>
            </label>
            <button type="submit" className="btn btn-purple" disabled={busy}>Assign tutor</button>
          </form>
          <div className="portal-student-list">
            {assignments.length === 0 ? <p className="portal-muted">No module assignments yet.</p> : assignments.map((assignment) => (
              <article className="portal-file-row" key={assignment.id}>
                <div>
                  <strong>{assignment.tutorName} · {assignment.courseCode} {assignment.courseName}</strong>
                  <p className="portal-muted">{assignment.division} · {assignment.termType} · Assigned {formatUtc(assignment.assignedAtUtc)}</p>
                </div>
                <button type="button" className="btn portal-quiet-button" disabled={busy} onClick={() => removeAssignment(assignment)}>Remove assignment</button>
              </article>
            ))}
          </div>
        </article>
      )}

      {tab === 'meet' && (
        <div className="portal-student-list">
          <form className="portal-card tutor-form" onSubmit={saveLink}>
            <h3 className="portal-section-title">{editingLinkId ? 'Edit Google Meet link' : 'Add Google Meet link'}</h3>
            <label className="form-field"><span>Room label</span><input required maxLength={100} value={linkForm.label} onChange={(event) => setLinkForm((current) => ({ ...current, label: event.target.value }))} /></label>
            <label className="form-field"><span>Google Meet URL</span><input required type="url" pattern="https://meet\.google\.com/.*" value={linkForm.meetUrl} onChange={(event) => setLinkForm((current) => ({ ...current, meetUrl: event.target.value }))} /></label>
            <label className="form-field"><span>Notes</span><textarea maxLength={1000} value={linkForm.notes} onChange={(event) => setLinkForm((current) => ({ ...current, notes: event.target.value }))} /></label>
            <div className="tutor-action-group">
              <button type="submit" className="btn btn-purple" disabled={busy}>{editingLinkId ? 'Save link' : 'Add link'}</button>
              {editingLinkId && <button type="button" className="btn portal-quiet-button" onClick={() => { setEditingLinkId(''); setLinkForm({ label: '', meetUrl: '', notes: '' }); }}>Cancel</button>}
            </div>
          </form>
          {meetLinks.map((link) => (
            <article className="portal-card" key={link.id}>
              <div className="portal-student-card">
                <div>
                  <span className={`badge ${link.isActive ? 'badge-enrolled' : 'badge-registered'}`}>{link.isActive ? 'Active' : 'Inactive'}</span>
                  <h3>{link.label}</h3>
                  <p><a href={link.meetUrl} target="_blank" rel="noreferrer">{link.meetUrl}</a></p>
                  <p className="portal-muted">Created {formatUtc(link.createdAtUtc)} · Updated {formatUtc(link.updatedAtUtc)} · {link.assignedSlotsCount} assigned slot(s) · {link.activeTutorsCount} active tutor(s) · {link.weeklyHoursBooked} hours/week</p>
                </div>
                <div className="tutor-action-group">
                  <button type="button" className="btn portal-quiet-button" disabled={busy} onClick={() => { setEditingLinkId(link.id); setLinkForm({ label: link.label, meetUrl: link.meetUrl, notes: link.notes || '' }); }}>Edit</button>
                  <button type="button" className="btn portal-quiet-button" disabled={busy} onClick={() => toggleLink(link)}>{link.isActive ? 'Deactivate' : 'Activate'}</button>
                </div>
              </div>
              {link.assignedSlots?.length > 0 && (
                <div className="portal-student-list">
                  {link.assignedSlots.map((slot) => (
                    <p className="portal-muted" key={slot.id}>{slot.tutorName} · {slot.dayOfWeek} {slot.startTime}–{slot.endTime} · Module {slot.courseOfferingId} · {slot.status}</p>
                  ))}
                </div>
              )}
              {link.assignedGroupSchedules?.length > 0 && (
                <div className="portal-student-list">
                  {link.assignedGroupSchedules.map((slot) => (
                    <p className="portal-muted" key={slot.id}>{slot.tutorName} · {slot.module} ({slot.division}) · {slot.dayOfWeek} {slot.startTime}–{slot.endTime} · Scheduled group</p>
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      )}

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
