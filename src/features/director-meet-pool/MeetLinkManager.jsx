import { useCallback, useEffect, useState } from 'react';
import {
  createMeetLink,
  getMeetLinks,
  setMeetLinkStatus,
  updateMeetLink,
} from '../../entities/meet-link/api/meetLinks.js';
import { formatUtc } from '../../shared/lib/formatters.js';

const EMPTY = [];
const EMPTY_FORM = { label: '', meetUrl: '', notes: '' };

export default function MeetLinkManager() {
  const [meetLinks, setMeetLinks] = useState(EMPTY);
  const [linkForm, setLinkForm] = useState(EMPTY_FORM);
  const [editingLinkId, setEditingLinkId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback((signal) => getMeetLinks(signal), []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal)
      .then((links) => {
        if (!controller.signal.aborted) setMeetLinks(links);
      })
      .catch((loadError) => {
        if (!controller.signal.aborted) setError(loadError.message);
      });
    return () => controller.abort();
  }, [load]);

  const refreshAfterWrite = async () => {
    const links = await load(new AbortController().signal);
    setMeetLinks(links);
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
      setLinkForm(EMPTY_FORM);
      await refreshAfterWrite();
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
      await refreshAfterWrite();
    } catch (statusError) {
      setError(statusError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="portal-student-list">
      {error && <p className="portal-form-error" role="alert">{error}</p>}
      {message && <p className="portal-form-message" role="status">{message}</p>}
      <form className="portal-card tutor-form" onSubmit={saveLink}>
        <h3 className="portal-section-title">{editingLinkId ? 'Edit Google Meet link' : 'Add Google Meet link'}</h3>
        <label className="form-field"><span>Room label</span><input required maxLength={100} value={linkForm.label} onChange={(event) => setLinkForm((current) => ({ ...current, label: event.target.value }))} /></label>
        <label className="form-field"><span>Google Meet URL</span><input required type="url" pattern="https://meet\.google\.com/.*" value={linkForm.meetUrl} onChange={(event) => setLinkForm((current) => ({ ...current, meetUrl: event.target.value }))} /></label>
        <label className="form-field"><span>Notes</span><textarea maxLength={1000} value={linkForm.notes} onChange={(event) => setLinkForm((current) => ({ ...current, notes: event.target.value }))} /></label>
        <div className="tutor-action-group">
          <button type="submit" className="btn btn-purple" disabled={busy}>{editingLinkId ? 'Save link' : 'Add link'}</button>
          {editingLinkId && <button type="button" className="btn portal-quiet-button" onClick={() => { setEditingLinkId(''); setLinkForm(EMPTY_FORM); }}>Cancel</button>}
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
  );
}
