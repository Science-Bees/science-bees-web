import { useEffect, useState } from 'react';
import {
  createSessionDeliveryLog,
  getSessionDeliveryLogs,
  getTutorSessionGroups,
} from '../../services/analytics';

function getLocalDateInputValue() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function TutorSessionDeliveryCard() {
  const [logs, setLogs] = useState([]);
  const [groups, setGroups] = useState([]);
  const [groupId, setGroupId] = useState('');
  const [sessionDate, setSessionDate] = useState(getLocalDateInputValue);
  const [status, setStatus] = useState('Held');
  const [pulse, setPulse] = useState('Good');
  const [attendees, setAttendees] = useState('0');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      getSessionDeliveryLogs(controller.signal),
      getTutorSessionGroups(controller.signal),
    ])
      .then(([sessionLogs, tutorGroups]) => {
        if (controller.signal.aborted) return;
        setLogs(sessionLogs);
        setGroups(tutorGroups);
      })
      .catch((loadError) => {
        if (!controller.signal.aborted) setError(loadError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;
    if (!groupId) {
      setError('Choose an active tutor group before logging a session.');
      return;
    }

    setSaving(true);
    setError('');
    setMessage('');
    try {
      const saved = await createSessionDeliveryLog({
        tutorGroupId: groupId,
        sessionDate,
        attendeesCount: status === 'Held' ? Number(attendees) : 0,
        status,
        tutorPulse: pulse,
        notes: notes.trim(),
      });
      setLogs((current) => [saved, ...current]);
      setNotes('');
      setMessage('Session delivery and pulse check saved.');
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <article className="portal-card tutor-form">
      <h3 className="portal-section-title">Log session &amp; pulse check</h3>
      <p className="portal-muted">Record delivered sessions and flag when you need support or are overloaded.</p>
      {error && <p className="portal-form-error" role="alert">{error}</p>}
      {message && <p className="portal-form-message" role="status">{message}</p>}
      {loading && <p className="portal-muted">Loading tutor groups and recent logs…</p>}
      {groups.length === 0 ? (
        <p className="portal-muted">No tutor groups are assigned to your account yet.</p>
      ) : (
        <form className="tutor-form-grid" onSubmit={handleSubmit}>
          <label className="form-field"><span>Tutor group</span>
            <select required value={groupId} onChange={(event) => setGroupId(event.target.value)}>
              <option value="">Choose a group</option>
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.subject} · {group.gradeOrYear} · {group.academicYear}{group.isActive ? '' : ' (archived)'}
                </option>
              ))}
            </select>
          </label>
          <label className="form-field"><span>Session date</span>
            <input required type="date" max={getLocalDateInputValue()}
              value={sessionDate} onChange={(event) => setSessionDate(event.target.value)} />
          </label>
          <label className="form-field"><span>Delivery status</span>
            <select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="Held">Held</option>
              <option value="Rescheduled">Rescheduled</option>
              <option value="Missed">Missed</option>
            </select>
          </label>
          <label className="form-field"><span>Attendees</span>
            <input type="number" min="0" max="1000" disabled={status !== 'Held'}
              value={status === 'Held' ? attendees : '0'}
              onChange={(event) => setAttendees(event.target.value)} />
          </label>
          <label className="form-field"><span>Tutor pulse</span>
            <select value={pulse} onChange={(event) => setPulse(event.target.value)}>
              <option value="Good">Good</option>
              <option value="NeedsSupport">Needs support</option>
              <option value="Overloaded">Overloaded</option>
            </select>
          </label>
          <label className="form-field"><span>Notes (optional)</span>
            <textarea maxLength="2000" value={notes} onChange={(event) => setNotes(event.target.value)} />
          </label>
          <button type="submit" className="btn btn-purple" disabled={saving}>
            {saving ? 'Saving…' : 'Save session log'}
          </button>
        </form>
      )}
      {!loading && logs.length > 0 && (
        <p className="portal-muted">Your latest delivery log: {logs[0].sessionDate} · {logs[0].status} · pulse {logs[0].tutorPulse}</p>
      )}
    </article>
  );
}
