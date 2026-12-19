import { useEffect, useState } from 'react';
import { LoaderCircle, X } from 'lucide-react';
import { assignTutorGroup, createTutorGroup, getTutorGroups } from '@entities/tutor-group';
import styles from './TutorGroupAssignmentDialog.module.css';

const EMPTY_FORM = {
  tier: 'A',
  dayOfWeek: '',
  startTime: '',
  endTime: '',
};
const EMPTY_OFFERINGS = [];

export default function TutorGroupAssignmentDialog({
  application,
  mode,
  onClose,
  onComplete,
}) {
  const offerings = application.approvedCourseOfferings || EMPTY_OFFERINGS;
  const [courseOfferingId, setCourseOfferingId] = useState(offerings[0]?.id || '');
  const [groupResult, setGroupResult] = useState({ courseOfferingId: '', groups: [] });
  const [loadedOfferingId, setLoadedOfferingId] = useState('');
  const [groupLoadError, setGroupLoadError] = useState({ courseOfferingId: '', message: '' });
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const groups = groupResult.courseOfferingId === courseOfferingId
    ? groupResult.groups
    : [];
  const loadingGroups = mode === 'assign' &&
    Boolean(courseOfferingId) &&
    loadedOfferingId !== courseOfferingId;
  const currentGroupLoadError = groupLoadError.courseOfferingId === courseOfferingId
    ? groupLoadError.message
    : '';

  useEffect(() => {
    if (mode !== 'assign' || !courseOfferingId) return undefined;

    const controller = new AbortController();
    getTutorGroups({ courseOfferingId, signal: controller.signal })
      .then((result) => {
        if (!Array.isArray(result)) {
          throw new Error('The API returned an invalid tutor-group response.');
        }
        const matchingGroups = result.filter(
          (group) => group.courseOfferingId === courseOfferingId && group.isActive
        );
        setGroupResult({ courseOfferingId, groups: matchingGroups });
        setGroupLoadError({ courseOfferingId: '', message: '' });
        setSelectedGroupId(matchingGroups[0]?.id || '');
      })
      .catch((loadError) => {
        if (!controller.signal.aborted) {
          setGroupResult({ courseOfferingId, groups: [] });
          setGroupLoadError({
            courseOfferingId,
            message: loadError.message || 'Existing groups could not be loaded.',
          });
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadedOfferingId(courseOfferingId);
      });
    return () => controller.abort();
  }, [courseOfferingId, mode]);

  const selectedOffering = offerings.find((offering) => offering.id === courseOfferingId);

  const updateForm = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (!selectedOffering) {
      setError('Choose an offering approved for this tutor.');
      return;
    }
    if (mode === 'assign' && !selectedGroupId) {
      setError('Choose an existing group to assign.');
      return;
    }
    const hasAnyScheduleValue = Boolean(form.dayOfWeek || form.startTime || form.endTime);
    if (mode === 'create' &&
        hasAnyScheduleValue &&
        (!form.dayOfWeek || !form.startTime || !form.endTime)) {
      setError('Complete the day, start time, and end time or leave the schedule empty.');
      return;
    }

    setSaving(true);
    try {
      if (mode === 'assign') {
        const selectedGroup = groups.find((group) => group.id === selectedGroupId);
        if (selectedGroup?.tutorAccountId &&
            selectedGroup.tutorAccountId !== application.tutorAccountId &&
            !window.confirm(
              `This group is currently assigned to ${selectedGroup.tutorName}. Reassign it to ${application.applicantName}?`
            )) {
          return;
        }
        await assignTutorGroup(selectedGroupId, application.id);
      } else {
        const payload = {
          tutorApplicationId: application.id,
          courseOfferingId,
          tier: form.tier.trim(),
          schedule: hasAnyScheduleValue
            ? [{
              dayOfWeek: form.dayOfWeek,
              startTime: form.startTime,
              endTime: form.endTime,
              timeZone: 'Africa/Johannesburg',
            }]
            : [],
        };
        await createTutorGroup(payload);
      }
      onComplete();
    } catch (saveError) {
      setError(saveError.message || 'The tutor group could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className={styles.backdrop}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <section
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-busy={saving}
        aria-labelledby="tutor-group-dialog-title"
      >
        <header className={styles.header}>
          <div>
            <p className={styles.eyebrow}>Approved tutor · {application.applicantName}</p>
            <h2 id="tutor-group-dialog-title">
              {mode === 'assign' ? 'Assign an existing group' : 'Create a tutor group'}
            </h2>
            <p>Only course offerings approved for this tutor are available.</p>
          </div>
          <button
            className={styles.closeButton}
            type="button"
            aria-label="Close group assignment"
            disabled={saving}
            onClick={onClose}
          >
            <X size={19} />
          </button>
        </header>

        <form className={styles.form} onSubmit={submit}>
          <label>
            Approved course offering
            <select
              value={courseOfferingId}
              onChange={(event) => {
                setCourseOfferingId(event.target.value);
                setError('');
              }}
              disabled={saving || offerings.length === 0}
              required
            >
              {offerings.map((offering) => (
                <option key={offering.id} value={offering.id}>
                  {offering.code} · {offering.name} · {offering.gradeOrLevel}
                </option>
              ))}
            </select>
          </label>

          {mode === 'assign' ? (
            <label>
              Existing group
              <select
                value={selectedGroupId}
                onChange={(event) => setSelectedGroupId(event.target.value)}
                disabled={saving || loadingGroups || groups.length === 0}
                required
              >
                {groups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.courseCode} · Tier {group.tier} · {group.tutorName}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <>
              <label>
                Group tier
                <input
                  value={form.tier}
                  onChange={updateForm('tier')}
                  maxLength={80}
                  required
                />
              </label>
              <fieldset className={styles.schedule}>
                <legend>Weekly schedule (optional)</legend>
                <label>
                  Day
                  <select value={form.dayOfWeek} onChange={updateForm('dayOfWeek')}>
                    <option value="">No schedule</option>
                    {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
                      .map((day) => <option key={day} value={day}>{day}</option>)}
                  </select>
                </label>
                <label>
                  Start
                  <input type="time" value={form.startTime} onChange={updateForm('startTime')} />
                </label>
                <label>
                  End
                  <input type="time" value={form.endTime} onChange={updateForm('endTime')} />
                </label>
              </fieldset>
            </>
          )}

          {mode === 'assign' && loadingGroups && (
            <p className={styles.status} role="status">Loading matching groups…</p>
          )}
          {mode === 'assign' &&
            !loadingGroups &&
            !error &&
            !currentGroupLoadError &&
            groups.length === 0 && (
            <p className={styles.status}>No existing groups match this approved offering.</p>
          )}
          {currentGroupLoadError && (
            <p className={styles.error} role="alert">{currentGroupLoadError}</p>
          )}
          {error && <p className={styles.error} role="alert">{error}</p>}

          <footer className={styles.footer}>
            <button type="button" className={styles.secondaryButton} onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button
              type="submit"
              className={styles.primaryButton}
              disabled={
                saving ||
                offerings.length === 0 ||
                (mode === 'assign' && (loadingGroups || groups.length === 0))
              }
            >
              {saving ? <><LoaderCircle size={16} className={styles.spinner} /> Saving…</> : 'Save group'}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
