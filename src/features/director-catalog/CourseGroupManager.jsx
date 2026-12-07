import { useEffect, useState } from 'react';
import { getTutorGroups, saveTutorGroups } from '../../entities/course-offering/api/courseOfferings.js';
import { getAcademicTermLabel } from '../../entities/course-offering/lib/academicTerms.js';

function formatSchedule(schedule = []) {
  return schedule.map((slot) => `${slot.day} ${slot.startTime}-${slot.endTime}`).join(', ');
}

function parseSchedule(value, isActive) {
  if (!value.trim()) {
    if (isActive) {
      throw new Error('Each active tutor group needs exactly two weekly sessions on different days.');
    }
    return [];
  }
  const schedule = value.split(/[,\n;]+/).map((text) => {
    const match = text.trim().match(/^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\s+(\d{2}:\d{2})-(\d{2}:\d{2})$/i);
    if (!match) {
      throw new Error('Use two schedule entries on different days, such as “Monday 16:00-17:00, Wednesday 16:00-17:00”.');
    }
    return {
      day: `${match[1][0].toUpperCase()}${match[1].slice(1).toLowerCase()}`,
      startTime: match[2],
      endTime: match[3],
    };
  });
  if (schedule.length !== 2 ||
    new Set(schedule.map((slot) => slot.day.toLowerCase())).size !== 2) {
    throw new Error('Each scheduled tutor group needs exactly two weekly sessions on different days.');
  }
  return schedule;
}

export default function CourseGroupManager({ tutors = [], division }) {
  const [groups, setGroups] = useState([]);
  const [scheduleText, setScheduleText] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    getTutorGroups(controller.signal)
      .then((items) => {
        setGroups(items);
        setScheduleText(Object.fromEntries(items.map((group) => [group.id, formatSchedule(group.schedule)])));
      })
      .catch((loadError) => {
        if (!controller.signal.aborted) setError(loadError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const updateGroup = (id, field, value) => {
    setGroups((current) => current.map((group) => group.id === id ? { ...group, [field]: value } : group));
  };

  const updateTerm = (id, term) => {
    setGroups((current) => current.map((group) => group.id === id
      ? { ...group, term, openForMidYearIntake: term === 'FULL_YEAR' ? group.openForMidYearIntake : false }
      : group
    ));
  };

  const updateDivision = (id, nextDivision) => {
    setGroups((current) => current.map((group) => group.id === id
      ? {
          ...group,
          division: nextDivision,
          term: nextDivision === 'HS' ? 'FULL_YEAR' : group.term,
          openForMidYearIntake: nextDivision === 'HS' ? false : group.openForMidYearIntake,
        }
      : group
    ));
  };

  const addGroup = () => {
    const id = `draft-${Date.now()}`;
    setGroups((current) => [...current, {
      id,
      division,
      gradeOrYear: '',
      subject: '',
      tutorId: '',
      tutorName: '',
      tutorEmail: '',
      tutorWhatsapp: '',
      tutorWhatsappOverride: '',
      tutorEmailOverride: '',
      tutorNameOverride: '',
      tier: 'A',
      academicYear: new Date().getFullYear(),
      term: 'FULL_YEAR',
      openForMidYearIntake: false,
      whatsappGroupLink: '',
      schedule: [],
      isActive: false,
      capacity: 20,
    }]);
    setScheduleText((current) => ({ ...current, [id]: '' }));
    setSuccess('');
  };

  const removeGroup = (id) => {
    setGroups((current) => current.filter((group) => group.id !== id));
    setScheduleText((current) => {
      const remaining = { ...current };
      delete remaining[id];
      return remaining;
    });
  };

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const payload = groups.map((group) => ({
        id: group.id.startsWith('draft-') ? null : group.id,
        division: group.division,
        gradeOrYear: group.gradeOrYear,
        subject: group.subject,
        academicYear: Number(group.academicYear),
        term: group.division === 'HS' ? 'FULL_YEAR' : group.term,
        openForMidYearIntake: group.division === 'UNI' &&
          group.term === 'FULL_YEAR' &&
          group.openForMidYearIntake,
        tutorId: group.tutorId,
        tier: group.tier,
        whatsappGroupLink: group.whatsappGroupLink,
        schedule: parseSchedule(scheduleText[group.id] ?? formatSchedule(group.schedule), group.isActive),
        isActive: group.isActive,
        tutorWhatsappOverride: group.tutorWhatsappOverride || null,
        tutorEmailOverride: group.tutorEmailOverride || null,
        tutorNameOverride: group.tutorNameOverride || null,
      }));
      const saved = await saveTutorGroups(payload);
      setGroups(saved);
      setScheduleText(Object.fromEntries(saved.map((group) => [group.id, formatSchedule(group.schedule)])));
      setSuccess('Tutor groups saved.');
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <article className="portal-card" role="status">Loading tutor groups…</article>;
  }

  return (
    <section className="portal-student-list">
      <article className="portal-card">
        <h3 className="portal-section-title">Tutor groups &amp; active course offerings</h3>
        <p className="portal-muted">
          Active groups with marked availability and a non-conflicting timetable appear on the public registration form. Each group has a fixed capacity of 20 students. Tier A is allocated first.
        </p>
        {error && <p className="portal-form-error" role="alert">{error}</p>}
        {success && <p className="portal-form-message" role="status">{success}</p>}
        <form onSubmit={save}>
          <div className="course-group-list">
            {groups.map((group) => {
              const eligibleTutors = tutors.filter((tutor) =>
                !group.division || tutor.division === group.division
              );
              return (
                <fieldset className="course-group-card" key={group.id}>
                  <legend>
                    {group.subject || 'New tutor group'} · {group.gradeOrYear || 'Choose a level'} · {getAcademicTermLabel(group.term)} {group.academicYear} · Group {group.tier} · {group.isActive ? 'Active' : 'Inactive'}
                  </legend>
                  <div className="course-group-fields">
                    <label>
                      <span>Division</span>
                      <select value={group.division} onChange={(event) => updateDivision(group.id, event.target.value)}>
                        <option value="HS">High School</option>
                        <option value="UNI">University</option>
                      </select>
                    </label>
                    <label>
                      <span>Grade / year</span>
                      <input required maxLength={100} value={group.gradeOrYear} onChange={(event) => updateGroup(group.id, 'gradeOrYear', event.target.value)} />
                    </label>
                    <label>
                      <span>Subject / module</span>
                      <input required maxLength={100} value={group.subject} onChange={(event) => updateGroup(group.id, 'subject', event.target.value)} />
                    </label>
                    <label>
                      <span>Academic year</span>
                      <input
                        type="number"
                        required
                        min="2000"
                        max="9999"
                        value={group.academicYear || ''}
                        onChange={(event) => updateGroup(group.id, 'academicYear', event.target.value)}
                      />
                    </label>
                    <label>
                      <span>Term</span>
                      <select
                        value={group.division === 'HS' ? 'FULL_YEAR' : group.term || 'FULL_YEAR'}
                        disabled={group.division === 'HS'}
                        onChange={(event) => updateTerm(group.id, event.target.value)}
                      >
                        <option value="S1">Semester 1</option>
                        <option value="S2">Semester 2</option>
                        <option value="FULL_YEAR">Full Year</option>
                      </select>
                    </label>
                    {group.division === 'UNI' && group.term === 'FULL_YEAR' && (
                      <label className="course-group-active">
                        <input
                          type="checkbox"
                          checked={Boolean(group.openForMidYearIntake)}
                          onChange={(event) => updateGroup(group.id, 'openForMidYearIntake', event.target.checked)}
                        />
                        Open for Semester 2 intake
                      </label>
                    )}
                    <label>
                      <span>Assigned tutor</span>
                      <select required value={group.tutorId} onChange={(event) => updateGroup(group.id, 'tutorId', event.target.value)}>
                        <option value="">Choose tutor</option>
                        {eligibleTutors.map((tutor) => (
                          <option key={tutor.id} value={tutor.id}>{tutor.name} · {tutor.subject || tutor.email}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <span>Allocation tier (A–Z)</span>
                      <input required maxLength={1} value={group.tier} onChange={(event) => updateGroup(group.id, 'tier', event.target.value.toUpperCase())} />
                    </label>
                    <label>
                      <span>Tutor WhatsApp number</span>
                      <input type="tel" value={group.tutorWhatsappOverride || ''} onChange={(event) => updateGroup(group.id, 'tutorWhatsappOverride', event.target.value)} placeholder={group.tutorWhatsapp || 'Use approved application number'} />
                    </label>
                    <label>
                      <span>Tutor notification email</span>
                      <input type="email" value={group.tutorEmailOverride || ''} onChange={(event) => updateGroup(group.id, 'tutorEmailOverride', event.target.value)} placeholder={group.tutorEmail || 'Use approved application email'} />
                    </label>
                    <label>
                      <span>Tutor display name</span>
                      <input value={group.tutorNameOverride || ''} onChange={(event) => updateGroup(group.id, 'tutorNameOverride', event.target.value)} placeholder={group.tutorName || 'Use assigned tutor name'} />
                    </label>
                    <label className="course-group-wide">
                      <span>WhatsApp group invite link</span>
                      <input type="url" value={group.whatsappGroupLink} onChange={(event) => updateGroup(group.id, 'whatsappGroupLink', event.target.value)} placeholder="https://chat.whatsapp.com/…" />
                    </label>
                    <label className="course-group-wide">
                      <span>Weekly schedule (two different days, 30-minute increments)</span>
                      <input
                        value={scheduleText[group.id] ?? ''}
                        onChange={(event) => setScheduleText((current) => ({ ...current, [group.id]: event.target.value }))}
                        placeholder="Monday 16:00-17:30, Wednesday 16:00-17:30"
                      />
                    </label>
                    <label className="course-group-active">
                      <input type="checkbox" checked={group.isActive} onChange={(event) => updateGroup(group.id, 'isActive', event.target.checked)} />
                      Active and selectable
                    </label>
                    <p className="portal-muted">Capacity remaining: {group.capacity ?? 20} / 20</p>
                    <button type="button" className="btn portal-quiet-button" onClick={() => removeGroup(group.id)}>
                      Remove group
                    </button>
                  </div>
                </fieldset>
              );
            })}
          </div>
          <div className="tutor-action-group">
            <button type="button" className="btn portal-quiet-button" onClick={addGroup}>Add tutor group</button>
            <button type="submit" className="btn btn-purple" disabled={saving}>
              {saving ? 'Saving groups…' : 'Save tutor groups'}
            </button>
          </div>
        </form>
      </article>
    </section>
  );
}
