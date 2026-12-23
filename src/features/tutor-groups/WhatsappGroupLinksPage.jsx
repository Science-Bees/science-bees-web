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
import {
  Alert,
  Button,
  EmptyState,
  Input,
  Modal,
  ProgressStepper,
  Select,
  Skeleton,
  StatusBadge,
} from '@shared/ui';
import styles from './WhatsappGroupLinksPage.module.css';

const EMPTY_GROUPS = [];

function TutorGroupLinkCard({ group, onRefresh, onNotice, onError }) {
  const [whatsappDraft, setWhatsappDraft] = useState(undefined);
  const [meetLinkId, setMeetLinkId] = useState(group.assignedMeetLinkId ?? '');
  const [busyAction, setBusyAction] = useState('');
  const [confirmRemoveOpen, setConfirmRemoveOpen] = useState(false);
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
    setConfirmRemoveOpen(false);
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
  const hasWhatsapp = Boolean(group.whatsappGroupUrl);
  const hasMeetRoom = Boolean(group.assignedMeetLinkId);
  const readinessStep = hasWhatsapp ? (hasMeetRoom ? 2 : 1) : 0;

  return (
    <article className={styles.groupCard}>
      <div className={styles.groupDetails}>
        <p className={styles.eyebrow}>{group.division} · {group.academicYear}</p>
        <h2>{group.courseCode} · {group.courseName}</h2>
        <p>
          {group.gradeOrLevel} · Tier {group.tier} · Tutor: {group.tutorName}
        </p>
        <StatusBadge status={readinessStep === 2 ? 'success' : 'warning'}>
          {readinessStep === 2 ? 'Class links ready' : 'Class links pending'}
        </StatusBadge>
        <ProgressStepper
          steps={['WhatsApp invite', 'Google Meet room']}
          current={readinessStep}
        />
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
        <Input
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
          <Button
            type="submit"
            variant="primary"
            disabled={busyAction !== '' || !whatsappUrl.trim()}
            loading={busyAction === 'whatsapp'}
          >
            <Save size={16} />
            {group.whatsappGroupUrl ? 'Save invite' : 'Add invite'}
          </Button>
          {group.whatsappGroupUrl && (
            <Button
              variant="secondary"
              disabled={busyAction !== ''}
              onClick={() => setConfirmRemoveOpen(true)}
            >
              <Trash2 size={16} /> Remove invite
            </Button>
          )}
        </div>
      </form>
      <form className={`${styles.linkForm} ${styles.meetingForm}`} onSubmit={saveMeetLink}>
        <label htmlFor={`meet-link-${group.groupId}`}>Google Meet room for this offering and tier</label>
        <Select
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
        </Select>
        {loadingMeetLinks && (
          <div role="status" aria-label="Loading available meeting rooms">
            <Skeleton height="1rem" width="70%" />
          </div>
        )}
        {!group.whatsappGroupUrl ? (
          <Alert tone="info">Add a WhatsApp invite before assigning a meeting room.</Alert>
        ) : meetLinksError ? (
          <Alert tone="danger">{meetLinksError.message}</Alert>
        ) : !loadingMeetLinks && availableMeetLinks.length === 0 && !group.assignedMeetLinkId ? (
          <Alert tone="warning">No room is available. Confirm that the tutor has a weekly schedule and that existing bookings do not overlap.</Alert>
        ) : null}
        <Button
          type="submit"
          variant="secondary"
          disabled={
            busyAction !== '' ||
            !meetLinkId ||
            meetLinkId === group.assignedMeetLinkId ||
            !availableMeetLinks.some((link) => link.id === meetLinkId)
          }
          loading={busyAction === 'meet'}
        >
          <Save size={16} />
          {group.assignedMeetLinkId ? 'Update room assignment' : 'Assign room'}
        </Button>
      </form>
      <Modal
        open={confirmRemoveOpen}
        title="Remove this WhatsApp invite?"
        labelledBy={`remove-whatsapp-${group.groupId}`}
        onClose={() => setConfirmRemoveOpen(false)}
      >
        <p>
          Remove the WhatsApp invite for {group.courseCode}, Tier {group.tier}?
          Its history will be retained.
        </p>
        <div className={styles.linkActions}>
          <Button variant="secondary" onClick={() => setConfirmRemoveOpen(false)}>Cancel</Button>
          <Button variant="danger" loading={busyAction === 'whatsapp'} onClick={deleteWhatsappLink}>
            Remove invite
          </Button>
        </div>
      </Modal>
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
        <Button
          variant="secondary"
          disabled={isFetching}
          loading={isFetching}
          onClick={() => refetch()}
        >
          <RefreshCw size={16} />
          Refresh
        </Button>
      </header>

      {error && <Alert tone="danger">{error.message}</Alert>}
      {saveError && <Alert tone="danger">{saveError}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}

      <SharedMeetingRoomsManager operationsMode />

      <div>
        <h2 className={styles.listHeading}>WhatsApp and meeting-room assignments</h2>
        <p className={styles.helpText}>
          A Meet room can be shared by groups with non-overlapping class and interview schedules.
        </p>
      {isPending ? (
        <div className={styles.groupList} role="status" aria-label="Loading tutor groups">
          {[0, 1, 2].map((item) => <Skeleton height="9rem" key={item} />)}
        </div>
      ) : error ? null : groups.length === 0 ? (
        <EmptyState
          title="No active tutor groups"
          description="WhatsApp invites and shared Meet rooms can be assigned once active tutor groups exist."
        />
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
