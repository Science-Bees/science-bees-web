import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Plus, RefreshCw } from 'lucide-react';
import {
  createInterviewMeetingLink,
  getInterviewMeetingLinks,
  setInterviewMeetingLinkActive,
} from '@entities/tutor-application';

function formatSouthAfricanTime(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Time unavailable'
    : date.toLocaleString('en-ZA', {
      timeZone: 'Africa/Johannesburg',
      dateStyle: 'medium',
      timeStyle: 'short',
    });
}

export default function InterviewMeetingLinkManager() {
  const [links, setLinks] = useState([]);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const refresh = useCallback(async (signal) => {
    setLoading(true);
    setError('');
    try {
      setLinks(await getInterviewMeetingLinks(signal ? { signal } : {}));
    } catch (requestError) {
      if (!signal?.aborted) setError(requestError.message || 'Shared meeting rooms could not be loaded.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    getInterviewMeetingLinks({ signal: controller.signal })
      .then((meetingLinks) => setLinks(meetingLinks))
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setError(requestError.message || 'Shared meeting rooms could not be loaded.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const handleCreate = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const link = await createInterviewMeetingLink(name.trim(), url.trim());
      setLinks((current) => [...current, link].sort((first, second) => first.name.localeCompare(second.name)));
      setName('');
      setUrl('');
      setNotice('Shared meeting room added to the available pool.');
    } catch (requestError) {
      setError(requestError.message || 'The shared meeting room could not be added.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (link) => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const updatedLink = await setInterviewMeetingLinkActive(link.id, !link.isActive);
      setLinks((current) => current.map((item) => item.id === updatedLink.id ? updatedLink : item));
      setNotice(`${updatedLink.name} ${updatedLink.isActive ? 'enabled' : 'disabled'}.`);
    } catch (requestError) {
      setError(requestError.message || 'The shared meeting room status could not be changed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="portal-student-list tutor-interview-link-manager">
      <article className="portal-card">
        <h3 className="portal-section-title">Shared meeting rooms</h3>
        <p className="portal-muted">
          Add valid Google Meet rooms for tutor classes and interviews. A room
          cannot be assigned when its scheduled class or interview times overlap.
          Disabling a room prevents new assignments and interview bookings.
        </p>
        <form className="tutor-interview-link-form" onSubmit={handleCreate}>
          <label>
            <span>Room name</span>
            <input
              required
              maxLength={100}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Interview room A"
            />
          </label>
          <label>
            <span>Valid Google Meet URL</span>
            <input
              required
              type="url"
              maxLength={2048}
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://meet.google.com/abc-defg-hij"
            />
          </label>
          <button type="submit" className="btn btn-purple" disabled={saving}>
            <Plus size={15} /> {saving ? 'Saving…' : 'Add room'}
          </button>
        </form>
        {error && <p className="portal-form-error" role="alert">{error}</p>}
        {notice && <p className="portal-form-success" role="status">{notice}</p>}
      </article>

      <article className="portal-card">
        <div className="tutor-interview-link-heading">
          <div>
            <h3 className="portal-section-title">Room assignments</h3>
            <p className="portal-muted">Current usage, class schedules, and upcoming interviews are shown in South African time.</p>
          </div>
          <button type="button" className="btn portal-quiet-button" onClick={() => refresh()} disabled={loading || saving}>
            <RefreshCw size={15} className={loading ? 'is-spinning' : ''} />
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
        {loading && links.length === 0 ? (
          <p className="portal-muted" role="status">Loading shared meeting rooms…</p>
        ) : links.length === 0 ? (
          <p className="portal-muted">No shared meeting rooms have been added. Class and interview room assignment is blocked until a valid room is available.</p>
        ) : (
          <div className="tutor-interview-link-list">
            {links.map((link) => (
              <section className="tutor-interview-link-card" key={link.id}>
                <div className="tutor-interview-link-summary">
                  <div>
                    <h4>{link.name}</h4>
                    <a href={link.url} target="_blank" rel="noreferrer">
                      Open room <ExternalLink size={14} />
                    </a>
                  </div>
                  <div className="tutor-interview-link-actions">
                    <span className={`tutor-interview-link-status${link.isInUse ? ' is-in-use' : ''}`}>
                      {link.isInUse ? 'In use' : link.reservations.length > 0 || link.classReservations?.length > 0 ? 'Reserved' : link.isActive ? 'Active' : 'Disabled'}
                    </span>
                    <button
                      type="button"
                      className="btn portal-quiet-button"
                      disabled={saving}
                      onClick={() => handleToggleActive(link)}
                    >
                      {link.isActive ? 'Disable' : 'Enable'}
                    </button>
                  </div>
                </div>
                {link.reservations.length > 0 && (
                  <ul className="tutor-interview-reservations">
                    {link.reservations.map((reservation) => (
                      <li key={`${reservation.applicationId}-${reservation.startsAtUtc}`}>
                        <strong>{reservation.applicantName}</strong>
                        <span>
                          <strong>Reserved for:</strong>{' '}
                          {formatSouthAfricanTime(reservation.startsAtUtc)} – {formatSouthAfricanTime(reservation.endsAtUtc)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                {link.classReservations?.length > 0 && (
                  <ul className="tutor-interview-reservations">
                    {link.classReservations.map((reservation) => (
                      <li key={reservation.groupId}>
                        <strong>{reservation.courseCode} · Tier {reservation.tier}</strong>
                        <span>
                          {reservation.tutorName} · {reservation.schedule
                            .map((slot) => `${slot.dayOfWeek} ${slot.startTime}–${slot.endTime}`)
                            .join(', ')}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>
        )}
      </article>
    </div>
  );
}
