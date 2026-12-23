import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Pencil, Plus, RefreshCw, Save, X } from 'lucide-react';
import {
  createInterviewMeetingLink,
  getInterviewMeetingLinks,
  setInterviewMeetingLinkActive,
  updateInterviewMeetingLink,
  createOperationsMeetingRoom,
  getOperationsMeetingRooms,
  setOperationsMeetingRoomActive,
  updateOperationsMeetingRoom,
} from '../api/sharedMeetingRooms.js';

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

export default function SharedMeetingRoomsManager({ operationsMode = false }) {
  const [links, setLinks] = useState([]);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [editingId, setEditingId] = useState('');
  const [editName, setEditName] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const refresh = useCallback(async (signal) => {
    setLoading(true);
    setError('');
    try {
      const options = signal ? { signal } : {};
      setLinks(operationsMode
        ? await getOperationsMeetingRooms(options)
        : await getInterviewMeetingLinks(options));
    } catch (requestError) {
      if (!signal?.aborted) setError(requestError.message || 'Shared meeting rooms could not be loaded.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [operationsMode]);

  useEffect(() => {
    const controller = new AbortController();
    (operationsMode ? getOperationsMeetingRooms : getInterviewMeetingLinks)({
      signal: controller.signal,
    })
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
  }, [operationsMode]);

  const handleCreate = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const createRoom = operationsMode ? createOperationsMeetingRoom : createInterviewMeetingLink;
      const link = await createRoom(name.trim(), url.trim());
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

  const beginEdit = (link) => {
    setEditingId(link.id);
    setEditName(link.name);
    setEditUrl(link.url);
    setError('');
    setNotice('');
  };

  const handleUpdate = async (event, link) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const updateRoom = operationsMode ? updateOperationsMeetingRoom : updateInterviewMeetingLink;
      const updatedLink = await updateRoom(
        link.id,
        editName.trim(),
        editUrl.trim(),
      );
      setLinks((current) => current
        .map((item) => item.id === updatedLink.id ? updatedLink : item)
        .sort((first, second) => first.name.localeCompare(second.name)));
      setEditingId('');
      setNotice(`${updatedLink.name} updated.`);
    } catch (requestError) {
      setError(requestError.message || 'The shared meeting room could not be updated.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (link) => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const setRoomActive = operationsMode
        ? setOperationsMeetingRoomActive
        : setInterviewMeetingLinkActive;
      const updatedLink = await setRoomActive(link.id, !link.isActive);
      setLinks((current) => current.map((item) => item.id === updatedLink.id ? updatedLink : item));
      setNotice(`${updatedLink.name} ${updatedLink.isActive ? 'restored' : 'deleted from the active pool'}.`);
    } catch (requestError) {
      setError(requestError.message || 'The shared meeting room status could not be changed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="portal-student-list tutor-interview-link-manager">
      <article className="portal-card">
        <h3 className="portal-section-title">Shared Google Meet rooms</h3>
        <p className="portal-muted">
          Add rooms to the shared pool, then assign them to tutor groups below.
          One room can serve multiple groups when their class and interview times
          do not overlap. Deleted rooms are retained in history.
        </p>
        <form className="tutor-interview-link-form" onSubmit={handleCreate}>
          <label>
            <span>Room name</span>
            <input
              required
              maxLength={120}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Class room A"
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
            <h3 className="portal-section-title">Room pool and reservations</h3>
            <p className="portal-muted">Class schedules and upcoming interviews are shown in South African time.</p>
          </div>
          <button type="button" className="btn portal-quiet-button" onClick={() => refresh()} disabled={loading || saving}>
            <RefreshCw size={15} className={loading ? 'is-spinning' : ''} />
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
        {loading && links.length === 0 ? (
          <p className="portal-muted" role="status">Loading shared meeting rooms…</p>
        ) : links.length === 0 ? (
          <p className="portal-muted">No shared meeting rooms have been added.</p>
        ) : (
          <div className="tutor-interview-link-list">
            {links.map((link) => {
              const hasUpcomingInterviews = link.hasUpcomingInterviews
                ?? link.reservations?.length > 0;
              const isReserved = hasUpcomingInterviews || link.classReservations?.length > 0;
              return (
                <section className="tutor-interview-link-card" key={link.id}>
                  {editingId === link.id ? (
                    <form className="tutor-interview-link-form" onSubmit={(event) => handleUpdate(event, link)}>
                      <label>
                        <span>Room name</span>
                        <input required maxLength={120} value={editName} onChange={(event) => setEditName(event.target.value)} />
                      </label>
                      <label>
                        <span>Google Meet URL</span>
                        <input required type="url" maxLength={2048} value={editUrl} onChange={(event) => setEditUrl(event.target.value)} />
                      </label>
                      <p className="portal-muted">
                        A room URL cannot change while the room is assigned to a class or upcoming interview.
                      </p>
                      <div className="tutor-interview-link-actions">
                        <button type="submit" className="btn btn-purple" disabled={saving}>
                          <Save size={15} /> Save changes
                        </button>
                        <button type="button" className="btn portal-quiet-button" disabled={saving} onClick={() => setEditingId('')}>
                          <X size={15} /> Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="tutor-interview-link-summary">
                      <div>
                        <h4>{link.name}</h4>
                        <a href={link.url} target="_blank" rel="noreferrer">
                          Open room <ExternalLink size={14} />
                        </a>
                      </div>
                      <div className="tutor-interview-link-actions">
                        <span className={`tutor-interview-link-status${link.isInUse ? ' is-in-use' : ''}`}>
                          {link.isInUse ? 'In use' : isReserved ? 'Reserved' : link.isActive ? 'Active' : 'Deleted'}
                        </span>
                        <button type="button" className="btn portal-quiet-button" disabled={saving} onClick={() => beginEdit(link)}>
                          <Pencil size={14} /> Edit
                        </button>
                        <button
                          type="button"
                          className="btn portal-quiet-button"
                          disabled={saving || (link.isActive && isReserved)}
                          title={link.isActive && isReserved ? 'Reassign classes and interviews before deleting this room.' : undefined}
                          onClick={() => handleToggleActive(link)}
                        >
                          {link.isActive ? 'Delete' : 'Restore'}
                        </button>
                      </div>
                    </div>
                  )}
                  {link.reservations?.length > 0 && (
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
                  {operationsMode && link.hasUpcomingInterviews && (
                    <p className="portal-muted">
                      Upcoming interviews are booked in this room. The academic team must reassign them before deletion.
                    </p>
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
              );
            })}
          </div>
        )}
      </article>
    </div>
  );
}
