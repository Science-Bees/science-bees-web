import { useCallback, useEffect, useState } from 'react';
import { getManagedCourseOfferings } from '../../entities/course-offering/api/courseOfferings.js';
import {
  createTutorAssignment,
  deleteTutorAssignment,
  getTutorAssignments,
} from '../../entities/tutor/api/tutorAssignments.js';
import { formatUtc } from '../../shared/lib/formatters.js';

const EMPTY = [];

export default function TutorModuleAssignmentManager({ tutors = [] }) {
  const [assignments, setAssignments] = useState(EMPTY);
  const [offerings, setOfferings] = useState(EMPTY);
  const [tutorId, setTutorId] = useState('');
  const [offeringId, setOfferingId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback((signal) => Promise.all([
      getTutorAssignments(signal),
      getManagedCourseOfferings(signal),
    ]), []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal)
      .then(([nextAssignments, nextOfferings]) => {
        if (controller.signal.aborted) return;
        setAssignments(nextAssignments);
        setOfferings(nextOfferings);
      })
      .catch((loadError) => {
        if (!controller.signal.aborted) setError(loadError.message);
      });
    return () => controller.abort();
  }, [load]);

  const refreshAfterWrite = async () => {
    const [nextAssignments, nextOfferings] = await load(new AbortController().signal);
    setAssignments(nextAssignments);
    setOfferings(nextOfferings);
  };
  const activeTutors = tutors.filter((tutor) => tutor.role === 'tutor');
  const activeOfferings = offerings.filter((offering) => offering.isActive);

  const assignTutor = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await createTutorAssignment({ tutorAccountId: tutorId, courseOfferingId: offeringId });
      setMessage('Tutor assigned to the module.');
      await refreshAfterWrite();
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
      await refreshAfterWrite();
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="portal-card">
      <h3 className="portal-section-title">Assign tutors to modules</h3>
      {error && <p className="portal-form-error" role="alert">{error}</p>}
      {message && <p className="portal-form-message" role="status">{message}</p>}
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
  );
}
