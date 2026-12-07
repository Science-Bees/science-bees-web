import { useEffect, useState } from 'react';
import {
  createSessionDeliveryLog,
  getTutorSessionGroups,
} from '../../entities/session-log/api/analytics.js';
import { getCommissionNotice } from '../../entities/pricing/api/pricing.js';

function getSouthAfricanDateInputValue() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Johannesburg',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export default function TutorSessionDeliveryCard({ logs = [], onSessionLogSaved }) {
  const [groups, setGroups] = useState([]);
  const [groupId, setGroupId] = useState('');
  const [sessionDate, setSessionDate] = useState(getSouthAfricanDateInputValue);
  const [sessionEndTime, setSessionEndTime] = useState('');
  const [status, setStatus] = useState('Held');
  const [pulse, setPulse] = useState('Good');
  const [attendees, setAttendees] = useState('0');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [commissionNotice, setCommissionNotice] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      getTutorSessionGroups(controller.signal),
      getCommissionNotice(controller.signal),
    ])
      .then(([tutorGroups, notice]) => {
        if (controller.signal.aborted) return;
        setGroups(tutorGroups);
        setCommissionNotice(notice);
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
        sessionEndUtc: new Date(`${sessionDate}T${sessionEndTime}:00+02:00`).toISOString(),
        attendeesCount: status === 'Held' ? Number(attendees) : 0,
        status,
        tutorPulse: pulse,
        notes: notes.trim(),
      });
      onSessionLogSaved?.(saved);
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
      {commissionNotice && (
        <p className="portal-muted">
          Active company commission: {commissionNotice.companyCommissionPercent}% ·
          {' '}your share: {commissionNotice.tutorCommissionPercent}%.
          {commissionNotice.scheduledCompanyCommissionPercent != null && (
            <> Scheduled commission: {commissionNotice.scheduledCompanyCommissionPercent}% · notice issued {new Date(commissionNotice.commissionUpdatedAtUtc).toLocaleDateString('en-ZA')} · effective {new Date(commissionNotice.commissionNoticeEffectiveDateUtc).toLocaleDateString('en-ZA')}.</>
          )}
        </p>
      )}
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
            <input required type="date" max={getSouthAfricanDateInputValue()}
              value={sessionDate} onChange={(event) => setSessionDate(event.target.value)} />
          </label>
          <label className="form-field"><span>Session end time (South Africa)</span>
            <input required type="time" value={sessionEndTime} onChange={(event) => setSessionEndTime(event.target.value)} />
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
        <div className="portal-student-list">
          <h4 className="portal-section-title">Recent official session logs</h4>
          {logs.slice(0, 5).map((log) => (
            <div className="tutor-log-row" key={log.id}>
              <span className={`badge ${log.isLateSubmission ? 'badge-registered' : 'badge-enrolled'}`}>
                {log.isLateSubmission ? 'Late submission' : 'Submitted on time'}
              </span>
              <strong>{log.sessionDate} · {log.status}</strong>
              <span className="portal-muted">
                {log.attendeesCount} present · {log.isVerified ? 'Verified by Operations' : 'Awaiting Operations verification'}
              </span>
            </div>
          ))}
        </div>
      )}
    </article>
  );
}
