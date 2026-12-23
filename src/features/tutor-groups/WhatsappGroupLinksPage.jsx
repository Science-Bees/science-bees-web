import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink, RefreshCw, Save, Trash2 } from 'lucide-react';
import {
  assignTutorGroupMeetLink,
  getAvailableTutorGroupMeetLinks,
  getTutorGroupWhatsappAssignments,
  removeTutorGroupWhatsappLink,
  setTutorGroupWhatsappLink,
} from '@entities/tutor-group';
import SharedMeetingRoomsManager from '@entities/meeting-room';
import styles from './WhatsappGroupLinksPage.module.css';

const EMPTY_GROUPS = [];

function TutorGroupLinkCard({ group, onRefresh, onNotice, onError }) {
  const [whatsappDraft, setWhatsappDraft] = useState(undefined);
  const [meetLinkId, setMeetLinkId] = useState(group.assignedMeetLinkId ?? '');
  const [busyAction, setBusyAction] = useState('');
  const whatsappUrl = whatsappDraft ?? group.whatsappGroupUrl ?? '';
  const {
    data: availableMeetLinks = [],
    error: meetLinksError,
    isPending: loadingMeetLinks,
    refetch: refetchMeetLinks,
  } = useQuery({
    queryKey: ['operations-tutor-group-meet-links', group.groupId],
    queryFn: ({ signal }) => getAvailableTutorGroupMeetLinks(group.groupId, signal),
    enabled: Boolean(group.whatsappGroupUrl),
    retry: false,
  });

  const saveWhatsappLink = async (event) => {
    event.preventDefault();
    setBusyAction('whatsapp');
    onError('');
    onNotice('');
    try {
      await setTutorGroupWhatsappLink(group.groupId, whatsappUrl.trim());
      await onRefresh();
      setWhatsappDraft(undefined);
      onNotice(`WhatsApp invite saved for ${group.courseCode}, Tier ${group.tier}.`);
    } catch (requestError) {
      onError(requestError.message || 'The WhatsApp invite could not be saved.');
    } finally {
      setBusyAction('');
    }
  };

  const deleteWhatsappLink = async () => {
    if (!window.confirm(`Remove the WhatsApp invite for ${group.courseCode}, Tier ${group.tier}? Its history will be retained.`)) {
      return;
    }
    setBusyAction('whatsapp');
    onError('');
    onNotice('');
    try {
      await removeTutorGroupWhatsappLink(group.groupId);
      await onRefresh();
      onNotice(`WhatsApp invite removed for ${group.courseCode}, Tier ${group.tier}.`);
    } catch (requestError) {
      onError(requestError.message || 'The WhatsApp invite could not be removed.');
    } finally {
      setBusyAction('');
    }
  };

  const saveMeetLink = async (event) => {
    event.preventDefault();
    if (!meetLinkId || meetLinkId === group.assignedMeetLinkId) return;
    setBusyAction('meet');
    onError('');
    onNotice('');
    try {
      await assignTutorGroupMeetLink(group.groupId, meetLinkId);
      await onRefresh();
      await refetchMeetLinks();
      onNotice(`Google Meet room assigned to ${group.courseCode}, Tier ${group.tier}.`);
    } catch (requestError) {
      onError(requestError.message || 'The Google Meet room could not be assigned.');
    } finally {
      setBusyAction('');
    }
  };

  const hasCurrentRoomOption = availableMeetLinks.some((link) => link.id === group.assignedMeetLinkId);
  const showCurrentRoomFallback = group.assignedMeetLinkId && !hasCurrentRoomOption;

  return (
    <article className={styles.groupCard}>
      <div className={styles.groupDetails}>
        <p className={styles.eyebrow}>{group.division} · {group.academicYear}</p>
        <h2>{group.courseCode} · {group.courseName}</h2>
        <p>
          {group.gradeOrLevel} · Tier {group.tier} · Tutor: {group.tutorName}
        </p>
        {group.whatsappGroupUrl && (
          <a
            className={styles.currentLink}
            href={group.whatsappGroupUrl}
            target="_blank"
            rel="noreferrer"
          >
            Current WhatsApp invite <ExternalLink size={14} />
          </a>
        )}
        {group.assignedMeetUrl && (
          <a
            className={styles.currentLink}
            href={group.assignedMeetUrl}
            target="_blank"
            rel="noreferrer"
          >
            Current Google Meet room <ExternalLink size={14} />
          </a>
        )}
      </div>
      <form className={styles.linkForm} onSubmit={saveWhatsappLink}>
        <label htmlFor={`whatsapp-link-${group.groupId}`}>WhatsApp invite URL</label>
        <input
          id={`whatsapp-link-${group.groupId}`}
          type="url"
          required
          maxLength={2048}
          value={whatsappUrl}
          onChange={(event) => setWhatsappDraft(event.target.value)}
          placeholder="https://chat.whatsapp.com/…"
          disabled={busyAction !== ''}
        />
        <div className={styles.linkActions}>
          <button
            type="submit"
            className={styles.saveButton}
            disabled={busyAction !== '' || !whatsappUrl.trim()}
          >
            <Save size={16} />
            {busyAction === 'whatsapp' ? 'Saving…' : group.whatsappGroupUrl ? 'Save invite' : 'Add invite'}
          </button>
          {group.whatsappGroupUrl && (
            <button
              type="button"
              className={styles.removeButton}
              disabled={busyAction !== ''}
              onClick={deleteWhatsappLink}
            >
              <Trash2 size={16} /> Remove invite
            </button>
          )}
        </div>
      </form>
      <form className={`${styles.linkForm} ${styles.meetingForm}`} onSubmit={saveMeetLink}>
        <label htmlFor={`meet-link-${group.groupId}`}>Google Meet room for this offering and tier</label>
        <select
          id={`meet-link-${group.groupId}`}
          value={meetLinkId}
          onChange={(event) => setMeetLinkId(event.target.value)}
          disabled={!group.whatsappGroupUrl || loadingMeetLinks || busyAction !== ''}
        >
          <option value="">
            {loadingMeetLinks ? 'Loading available rooms…' : 'Select an available room'}
          </option>
          {showCurrentRoomFallback && (
            <option value={group.assignedMeetLinkId}>
              Current assignment (not currently available) — {group.assignedMeetUrl}
            </option>
          )}
          {availableMeetLinks.map((link) => (
            <option key={link.id} value={link.id}>{link.name} — {link.url}</option>
          ))}
        </select>
        {!group.whatsappGroupUrl ? (
          <p className={styles.helpText}>Add a WhatsApp invite before assigning a meeting room.</p>
        ) : meetLinksError ? (
          <p className={styles.error} role="alert">{meetLinksError.message}</p>
        ) : !loadingMeetLinks && availableMeetLinks.length === 0 && !group.assignedMeetLinkId ? (
          <p className={styles.helpText}>No room is available. Confirm that the tutor has a weekly schedule and that existing bookings do not overlap.</p>
        ) : null}
        <button
          type="submit"
          className={styles.saveButton}
          disabled={
            busyAction !== '' ||
            !meetLinkId ||
            meetLinkId === group.assignedMeetLinkId ||
            !availableMeetLinks.some((link) => link.id === meetLinkId)
          }
        >
          <Save size={16} />
          {busyAction === 'meet' ? 'Assigning…' : group.assignedMeetLinkId ? 'Update room assignment' : 'Assign room'}
        </button>
      </form>
    </article>
  );
}

export default function WhatsappGroupLinksPage() {
  const [saveError, setSaveError] = useState('');
  const [notice, setNotice] = useState('');
  const {
    data: groups = EMPTY_GROUPS,
    error,
    isPending,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ['operations-tutor-group-whatsapp'],
    queryFn: ({ signal }) => getTutorGroupWhatsappAssignments(signal),
    retry: false,
  });

  return (
    <section className={styles.page} aria-labelledby="class-links-title">
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>Operations</p>
          <h1 id="class-links-title">Class links</h1>
          <p>
            Manage the shared Google Meet room pool and assign a room and WhatsApp
            group invite to each active course offering, level, and tier.
          </p>
        </div>
        <button
          type="button"
          className={styles.refreshButton}
          disabled={isFetching}
          onClick={() => refetch()}
        >
          <RefreshCw size={16} className={isFetching ? styles.spinning : undefined} />
          Refresh
        </button>
      </header>

      {error && <p className={styles.error} role="alert">{error.message}</p>}
      {saveError && <p className={styles.error} role="alert">{saveError}</p>}
      {notice && <p className={styles.notice} role="status">{notice}</p>}

      <SharedMeetingRoomsManager operationsMode />

      <div>
        <h2 className={styles.listHeading}>WhatsApp and meeting-room assignments</h2>
        <p className={styles.helpText}>
          A Meet room can be shared by groups with non-overlapping class and interview schedules.
        </p>
      {isPending ? (
        <p className={styles.status} role="status">Loading tutor groups…</p>
      ) : groups.length === 0 ? (
        <p className={styles.status}>There are no active tutor groups to configure.</p>
      ) : (
        <div className={styles.groupList} aria-busy={isFetching}>
          {groups.map((group) => (
            <TutorGroupLinkCard
              key={`${group.groupId}:${group.assignedMeetLinkId ?? ''}:${group.whatsappGroupUrl ?? ''}`}
              group={group}
              onRefresh={refetch}
              onNotice={setNotice}
              onError={setSaveError}
            />
          ))}
        </div>
      )}
      </div>
    </section>
  );
}
