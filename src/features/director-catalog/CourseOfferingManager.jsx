import { useEffect, useState } from 'react';
import {
  createCourseOffering,
  deleteCourseOffering,
  getManagedCourseOfferings,
  toggleCourseOfferingStatus,
  updateCourseOffering,
} from '../../entities/course-offering/api/courseOfferings.js';
import { getAcademicTermLabel } from '../../entities/course-offering/lib/academicTerms.js';

const EMPTY_OFFERINGS = [];

function createEmptyForm() {
  return {
    division: 'HS',
    code: '',
    name: '',
    gradeOrLevel: 'Grade 10',
    term: 'FULL_YEAR',
    academicYear: 2027,
    isActive: true,
    isDemo: false,
    openForMidYearIntake: false,
    maxSeatsPerGroup: 20,
  };
}

export default function CourseOfferingManager() {
  const [offeringsResult, setOfferingsResult] = useState({
    offerings: EMPTY_OFFERINGS,
    error: '',
    loaded: false,
  });
  const [divisionFilter, setDivisionFilter] = useState('All');
  const [termFilter, setTermFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [form, setForm] = useState(createEmptyForm);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [saving, setSaving] = useState(false);
  const [pendingId, setPendingId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    getManagedCourseOfferings(controller.signal)
      .then((offerings) => {
        if (!controller.signal.aborted) {
          setOfferingsResult({ offerings, error: '', loaded: true });
        }
      })
      .catch((loadError) => {
        if (!controller.signal.aborted) {
          setOfferingsResult({ offerings: EMPTY_OFFERINGS, error: loadError.message, loaded: true });
        }
      });
    return () => controller.abort();
  }, []);

  const offerings = offeringsResult.offerings;
  const filteredOfferings = offerings.filter((offering) => {
    if (divisionFilter !== 'All' && offering.division !== divisionFilter) return false;
    if (termFilter !== 'All' && (offering.termType || offering.term) !== termFilter) return false;
    if (statusFilter === 'Active' && !offering.isActive) return false;
    if (statusFilter === 'Archived' && offering.isActive) return false;
    return true;
  });

  const setField = (field, value) => {
    setForm((current) => {
      const next = { ...current, [field]: value };
      if (field === 'division' && value === 'HS') {
        next.term = 'FULL_YEAR';
        next.openForMidYearIntake = false;
      }
      if (field === 'term' && value !== 'FULL_YEAR') {
        next.openForMidYearIntake = false;
      }
      return next;
    });
  };

  const startEditing = (offering) => {
    setEditingId(offering.id);
    setForm({
      division: offering.division,
      code: offering.code,
      name: offering.name,
      gradeOrLevel: offering.gradeOrLevel,
      term: offering.termType || offering.term,
      academicYear: offering.academicYear,
      isActive: offering.isActive,
      isDemo: offering.isDemo,
      openForMidYearIntake: offering.openForMidYearIntake,
      maxSeatsPerGroup: offering.maxSeatsPerGroup,
    });
    setFormOpen(true);
    setError('');
    setSuccess('');
  };

  const cancelEditing = () => {
    setEditingId('');
    setForm(createEmptyForm());
    setFormOpen(false);
    setError('');
  };

  const saveOffering = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    const payload = {
      ...form,
      division: form.division,
      academicYear: Number(form.academicYear),
      termType: form.division === 'HS' ? 'FULL_YEAR' : form.term,
      maxSeatsPerGroup: Number(form.maxSeatsPerGroup),
      openForMidYearIntake: form.division === 'UNI' &&
        form.term === 'FULL_YEAR' &&
        form.openForMidYearIntake,
    };
    try {
      const saved = editingId
        ? await updateCourseOffering(editingId, payload)
        : await createCourseOffering(payload);
      setOfferingsResult((current) => ({
        ...current,
        offerings: editingId
          ? current.offerings.map((item) => item.id === saved.id ? { ...item, ...saved } : item)
          : [...current.offerings, saved],
      }));
      setSuccess(editingId ? 'Subject or module updated.' : 'Subject or module created.');
      setEditingId('');
      setForm(createEmptyForm());
      setFormOpen(false);
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (offering) => {
    setPendingId(offering.id);
    setError('');
    setSuccess('');
    try {
      const updated = await toggleCourseOfferingStatus(offering.id, !offering.isActive);
      setOfferingsResult((current) => ({
        ...current,
        offerings: current.offerings.map((item) => item.id === updated.id ? { ...item, ...updated } : item),
      }));
      setSuccess(`${updated.name} ${updated.isActive ? 'activated' : 'archived'}.`);
    } catch (statusError) {
      setError(statusError.message);
    } finally {
      setPendingId('');
    }
  };

  const removeOffering = async (offering) => {
    if (!window.confirm(`Permanently delete ${offering.name} (${offering.gradeOrLevel}, ${getAcademicTermLabel(offering.termType || offering.term)} ${offering.academicYear})? Linked modules cannot be deleted; archive them instead.`)) {
      return;
    }
    setPendingId(offering.id);
    setError('');
    setSuccess('');
    try {
      await deleteCourseOffering(offering.id);
      setOfferingsResult((current) => ({
        ...current,
        offerings: current.offerings.filter((item) => item.id !== offering.id),
      }));
      if (editingId === offering.id) cancelEditing();
      setSuccess('Subject or module deleted.');
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setPendingId('');
    }
  };

  return (
    <section className="portal-student-list">
      <article className="portal-card">
        <h3 className="portal-section-title">Subject &amp; module catalog</h3>
        <p className="portal-muted">
          Manage the subjects and modules available to students and tutor applicants. If an offering is linked to groups, registrations, or assessments, archive it instead of deleting it.
        </p>
        {error && <p className="portal-form-error" role="alert">{error}</p>}
        {offeringsResult.error && <p className="portal-form-error" role="alert">{offeringsResult.error}</p>}
        {success && <p className="portal-form-message" role="status">{success}</p>}

        <button
          type="button"
          className="btn btn-purple"
          onClick={() => {
            setEditingId('');
            setForm(createEmptyForm());
            setError('');
            setFormOpen(true);
          }}
        >
          Add subject / module
        </button>

        {formOpen && (
          <div
            className="tutor-review-modal-backdrop"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !saving) cancelEditing();
            }}
          >
            <section
              className="tutor-review-modal course-offering-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="course-offering-form-title"
            >
              <header className="tutor-review-modal-header">
                <h2 id="course-offering-form-title">
                  {editingId ? 'Edit subject / module' : 'Add subject / module'}
                </h2>
                <button
                  type="button"
                  className="tutor-review-modal-close"
                  aria-label="Close module form"
                  onClick={cancelEditing}
                >
                  Close
                </button>
              </header>
              {error && <p className="portal-form-error" role="alert">{error}</p>}
              <form className="course-group-fields course-offering-form" onSubmit={saveOffering}>
                <label>
                  <span>Code</span>
                  <input required maxLength={40} value={form.code} onChange={(event) => setField('code', event.target.value)} />
                </label>
                <label>
                  <span>Name</span>
                  <input required maxLength={120} value={form.name} onChange={(event) => setField('name', event.target.value)} />
                </label>
                <label>
                  <span>Division</span>
                  <select value={form.division} onChange={(event) => setField('division', event.target.value)}>
                    <option value="HS">High School</option>
                    <option value="UNI">University</option>
                  </select>
                </label>
                <label>
                  <span>Grade / level</span>
                  <input required maxLength={100} value={form.gradeOrLevel} onChange={(event) => setField('gradeOrLevel', event.target.value)} />
                </label>
                <label>
                  <span>Term type</span>
                  <select
                    value={form.division === 'HS' ? 'FULL_YEAR' : form.term}
                    disabled={form.division === 'HS'}
                    onChange={(event) => setField('term', event.target.value)}
                  >
                    <option value="FULL_YEAR">Full Year</option>
                    <option value="S1">Semester 1</option>
                    <option value="S2">Semester 2</option>
                  </select>
                </label>
                <label>
                  <span>Academic year</span>
                  <input
                    required
                    type="number"
                    min="2000"
                    max="9999"
                    value={form.academicYear}
                    onChange={(event) => setField('academicYear', event.target.value)}
                  />
                </label>
                <label>
                  <span>Maximum seats per group</span>
                  <input
                    required
                    type="number"
                    min="1"
                    max="500"
                    value={form.maxSeatsPerGroup}
                    onChange={(event) => setField('maxSeatsPerGroup', event.target.value)}
                  />
                </label>
                <label className="course-group-active">
                  <input type="checkbox" checked={form.isActive} onChange={(event) => setField('isActive', event.target.checked)} />
                  Active
                </label>
                <label className="course-group-active">
                  <input type="checkbox" checked={form.isDemo} onChange={(event) => setField('isDemo', event.target.checked)} />
                  Demo offering
                </label>
                {form.division === 'UNI' && form.term === 'FULL_YEAR' && (
                  <label className="course-group-active">
                    <input
                      type="checkbox"
                      checked={form.openForMidYearIntake}
                      onChange={(event) => setField('openForMidYearIntake', event.target.checked)}
                    />
                    Open for Semester 2 intake
                  </label>
                )}
                <div className="tutor-action-group course-group-wide">
                  <button type="submit" className="btn btn-purple" disabled={saving}>
                    {saving ? 'Saving…' : editingId ? 'Save module changes' : 'Add module'}
                  </button>
                  <button type="button" className="btn portal-quiet-button" onClick={cancelEditing}>
                    Cancel
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}

        <div className="course-group-fields" aria-label="Subject and module filters">
          <label>
            <span>Division</span>
            <select value={divisionFilter} onChange={(event) => setDivisionFilter(event.target.value)}>
              <option value="All">All</option>
              <option value="HS">High School</option>
              <option value="UNI">University</option>
            </select>
          </label>
          <label>
            <span>Term</span>
            <select value={termFilter} onChange={(event) => setTermFilter(event.target.value)}>
              <option value="All">All terms</option>
              <option value="FULL_YEAR">Full Year</option>
              <option value="S1">Semester 1</option>
              <option value="S2">Semester 2</option>
            </select>
          </label>
          <label>
            <span>Status</span>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="All">All</option>
              <option value="Active">Active</option>
              <option value="Archived">Archived</option>
            </select>
          </label>
        </div>

        {!offeringsResult.loaded ? (
          <p className="portal-muted" role="status">Loading subjects and modules…</p>
        ) : filteredOfferings.length === 0 ? (
          <p className="portal-muted">No offerings match these filters.</p>
        ) : (
          <div className="course-group-list">
            {filteredOfferings.map((offering) => (
              <article className="course-group-card" key={offering.id}>
                <h4>{offering.code} · {offering.name}</h4>
                <p className="portal-muted">
                  {offering.division === 'HS' ? 'High School' : 'University'} · {offering.gradeOrLevel} · {getAcademicTermLabel(offering.termType || offering.term)} · {offering.academicYear} · {offering.isDemo ? 'Demo · ' : ''}{offering.isActive ? 'Active' : 'Archived'}
                </p>
                <p className="portal-muted">
                  {offering.activeStudentEnrollmentCount ?? 0} active enrollment(s) · {offering.registrationCount ?? 0} total registration reference(s) · {offering.activeTutorGroupCount ?? 0} active tutor group(s) · {offering.activeTutorAssignmentCount ?? 0} active tutor assignment(s)
                </p>
                <div className="tutor-action-group">
                  <button type="button" className="btn portal-quiet-button" onClick={() => startEditing(offering)}>
                    Edit module
                  </button>
                  <button
                    type="button"
                    className="btn portal-quiet-button"
                    disabled={pendingId === offering.id}
                    onClick={() => toggleStatus(offering)}
                  >
                    {pendingId === offering.id ? 'Updating…' : offering.isActive ? 'Archive' : 'Activate'}
                  </button>
                  <button
                    type="button"
                    className="btn portal-quiet-button"
                    disabled={pendingId === offering.id || offering.registrationCount > 0 || offering.tutorGroupCount > 0 || offering.tutorAssignmentCount > 0}
                    title={offering.registrationCount > 0 || offering.tutorGroupCount > 0 || offering.tutorAssignmentCount > 0
                      ? 'This offering has registration, tutor-group, or tutor-assignment references. Archive it instead.'
                      : 'Permanently delete this unused offering.'}
                    onClick={() => removeOffering(offering)}
                  >
                    Safe delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </article>
    </section>
  );
}
