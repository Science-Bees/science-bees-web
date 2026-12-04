import { useEffect, useState } from 'react';
import { getTutorGroups, saveTutorGroups } from '../../services/registrations';

function formatSchedule(schedule = []) {
  return schedule.map((slot) => `${slot.day} ${slot.startTime}-${slot.endTime}`).join(', ');
}

function parseSchedule(value) {
  if (!value.trim()) return [];
  return value.split(/[,\n;]+/).map((text) => {
    const match = text.trim().match(/^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\s+(\d{2}:\d{2})-(\d{2}:\d{2})$/i);
    if (!match) {
      throw new Error('Use schedule entries like “Monday 16:00-17:30”, separated by commas.');
    }
    return {
      day: `${match[1][0].toUpperCase()}${match[1].slice(1).toLowerCase()}`,
      startTime: match[2],
      endTime: match[3],
    };
  });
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
      tier: 'A',
      whatsappGroupLink: '',
      schedule: [],
      isActive: false,
      isDemo: false,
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
        tutorId: group.tutorId,
        tier: group.tier,
        whatsappGroupLink: group.whatsappGroupLink,
        schedule: parseSchedule(scheduleText[group.id] ?? formatSchedule(group.schedule)),
        isActive: group.isActive,
        isDemo: Boolean(group.isDemo),
        tutorWhatsappOverride: group.tutorWhatsappOverride || null,
      }));
      const saved = await saveTutorGroups(payload);
      setGroups(saved);
      setScheduleText(Object.fromEntries(saved.map((group) => [group.id, formatSchedule(group.schedule)])));
      setSuccess('Tutor groups saved. Active real groups are eligible for registration and enrollment; demo groups remain blocked from enrollment.');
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
          Active groups with marked availability and a non-conflicting timetable appear on the public registration form. Demo groups are labeled and cannot be enrolled; replace the demo tutor and WhatsApp link before clearing the demo flag. Each group has a fixed capacity of 20 students. Tier A is allocated first.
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
                    {group.subject || 'New tutor group'} · {group.gradeOrYear || 'Choose a level'} · Group {group.tier} · {group.isDemo ? 'Demo' : group.isActive ? 'Active' : 'Inactive'}
                  </legend>
                  <div className="course-group-fields">
                    <label>
                      <span>Division</span>
                      <select value={group.division} onChange={(event) => updateGroup(group.id, 'division', event.target.value)}>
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
                      <span>Tutor WhatsApp override (optional)</span>
                      <input type="tel" value={group.tutorWhatsappOverride || ''} onChange={(event) => updateGroup(group.id, 'tutorWhatsappOverride', event.target.value)} placeholder={group.tutorWhatsapp || 'Use approved application number'} />
                    </label>
                    <label className="course-group-wide">
                      <span>WhatsApp group invite link</span>
                      <input type="url" value={group.whatsappGroupLink} onChange={(event) => updateGroup(group.id, 'whatsappGroupLink', event.target.value)} placeholder="https://chat.whatsapp.com/…" />
                    </label>
                    <label className="course-group-wide">
                      <span>Weekly schedule (30-minute increments)</span>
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
                    <label className="course-group-active">
                      <input type="checkbox" checked={Boolean(group.isDemo)} onChange={(event) => updateGroup(group.id, 'isDemo', event.target.checked)} />
                      Demo only (blocks enrollment)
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
