import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, LoaderCircle } from 'lucide-react';
import {
  getTutorAvailabilityOverview,
  moveTutorAvailabilityToGroup,
  syncTutorModuleAssignment,
} from '@entities/tutor-availability';
import {
  assignTutorGroupMeetLink,
  getAvailableTutorGroupMeetLinks,
  getTutorGroups,
} from '@entities/tutor-group';
import { WeeklyAvailabilityPicker } from '@shared/ui';
import styles from './TutorAvailabilityOverviewPage.module.css';

function isOneHourSlot(slot) {
  const [startHour, startMinute] = slot.startTime.split(':').map(Number);
  const [endHour, endMinute] = slot.endTime.split(':').map(Number);
  return startMinute === 0 &&
    endHour * 60 + endMinute - (startHour * 60 + startMinute) === 60;
}

function formatOffering(offering) {
  if (!offering) return 'No unique active approved offering';
  return [offering.code, offering.name, offering.gradeOrLevel]
    .filter(Boolean)
    .join(' · ');
}

export default function TutorAvailabilityOverviewPage({
  canSyncOffering = true,
  canAssignAvailabilityGroup = false,
}) {
  const [tutors, setTutors] = useState([]);
  const [selectedTutorId, setSelectedTutorId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [tutorGroups, setTutorGroups] = useState([]);
  const [loadedTutorGroupContextId, setLoadedTutorGroupContextId] = useState('');
  const [groupError, setGroupError] = useState('');
  const [targetGroupId, setTargetGroupId] = useState('');
  const [movingAvailability, setMovingAvailability] = useState(false);
  const [availableMeetLinks, setAvailableMeetLinks] = useState([]);
  const [loadedMeetLinksGroupId, setLoadedMeetLinksGroupId] = useState('');
  const [selectedMeetLinkId, setSelectedMeetLinkId] = useState('');
  const [savingMeetLink, setSavingMeetLink] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    getTutorAvailabilityOverview(controller.signal)
      .then((items) => {
        setTutors(items);
        setSelectedTutorId(items[0]?.tutorAccountId || '');
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) setError(requestError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const selectedTutor = useMemo(
    () => tutors.find((tutor) => tutor.tutorAccountId === selectedTutorId) || null,
    [selectedTutorId, tutors],
  );
  const savedSlots = selectedTutor?.weeklyAvailability || [];
  const currentSlots = savedSlots.filter(isOneHourSlot);
  const hasLegacyTimes = savedSlots.some((slot) => !isOneHourSlot(slot));
  const selectedTutorAccountId = selectedTutor?.tutorAccountId || '';
  const selectedOfferingId = selectedTutor?.offering?.id || '';
  const gridSlots = currentSlots.map((slot) => ({
    dayOfWeek: slot.dayOfWeek,
    startTime: slot.startTime,
    endTime: slot.endTime,
  }));
  const groupId = selectedTutor?.assignedGroup?.id || '';
  const groupContextId = `${selectedTutorAccountId}:${selectedOfferingId}:${groupId}`;
  const availableTutorGroups = loadedTutorGroupContextId === groupContextId ? tutorGroups : [];
  const isLoadingTutorGroups = Boolean(
    canAssignAvailabilityGroup &&
    selectedOfferingId &&
    !groupError &&
    loadedTutorGroupContextId !== groupContextId,
  );
  const targetGroupIsAvailable = availableTutorGroups.some((group) => group.id === targetGroupId);
  const assignedMeetLinkId = selectedTutor?.assignedGroup?.assignedMeetLinkId || '';
  const loadingMeetLinks = Boolean(
    groupId && currentSlots.length === 2 && loadedMeetLinksGroupId !== groupId,
  );
  const selectedGroupMeetLinks = loadedMeetLinksGroupId === groupId
    ? availableMeetLinks
    : [];

  useEffect(() => {
    if (!canAssignAvailabilityGroup || !selectedOfferingId || !selectedTutorAccountId) {
      return undefined;
    }

    const controller = new AbortController();
    getTutorGroups({
      tutorAccountId: selectedTutorAccountId,
      courseOfferingId: selectedOfferingId,
      signal: controller.signal,
    })
      .then((items) => {
        const activeGroups = items.filter((group) => group.isActive);
        setGroupError('');
        setTutorGroups(activeGroups);
        setLoadedTutorGroupContextId(groupContextId);
        setTargetGroupId((current) => {
          if (activeGroups.some((group) => group.id === current)) return current;
          if (activeGroups.some((group) => group.id === groupId)) return groupId;
          return activeGroups.length === 1 ? activeGroups[0].id : '';
        });
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setGroupError(requestError.message || 'Tutor groups could not be loaded.');
        }
      });

    return () => controller.abort();
  }, [
    canAssignAvailabilityGroup,
    groupId,
    groupContextId,
    selectedOfferingId,
    selectedTutorAccountId,
  ]);

  useEffect(() => {
    if (!groupId || currentSlots.length !== 2) return undefined;
    const controller = new AbortController();
    getAvailableTutorGroupMeetLinks(groupId, controller.signal)
      .then((links) => {
        setAvailableMeetLinks(links);
        setSelectedMeetLinkId(
          links.some((link) => link.id === assignedMeetLinkId) ? assignedMeetLinkId : '',
        );
        setLoadedMeetLinksGroupId(groupId);
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setAvailableMeetLinks([]);
          setLoadedMeetLinksGroupId(groupId);
          setError(requestError.message || 'Available meeting rooms could not be loaded.');
        }
      });
    return () => controller.abort();
  }, [assignedMeetLinkId, currentSlots.length, groupId]);

  const handleSyncAssignment = async () => {
    if (!selectedTutor) return;
    setError('');
    setNotice('');
    setSyncing(true);
    try {
      await syncTutorModuleAssignment(selectedTutor.tutorAccountId);
      const updatedTutors = await getTutorAvailabilityOverview();
      setTutors(updatedTutors);
      setNotice(`${selectedTutor.tutorName}'s approved offering is now active.`);
    } catch (requestError) {
      setError(requestError.message || 'The tutor offering could not be activated.');
    } finally {
      setSyncing(false);
    }
  };

  const handleAssignMeetLink = async () => {
    const groupId = selectedTutor?.assignedGroup?.id;
    if (!groupId || !selectedMeetLinkId) return;
    setError('');
    setNotice('');
    setSavingMeetLink(true);
    try {
      const assignedGroup = await assignTutorGroupMeetLink(groupId, selectedMeetLinkId);
      setTutors((current) => current.map((tutor) => (
        tutor.tutorAccountId === selectedTutor.tutorAccountId
          ? { ...tutor, assignedGroup }
          : tutor
      )));
      setNotice(`${selectedTutor.tutorName}'s shared meeting room was assigned.`);
    } catch (requestError) {
      setError(requestError.message || 'The shared meeting room could not be assigned.');
    } finally {
      setSavingMeetLink(false);
    }
  };

  const handleMoveAvailability = async () => {
    if (!selectedTutor || !targetGroupId) return;
    setError('');
    setNotice('');
    setMovingAvailability(true);
    try {
      await moveTutorAvailabilityToGroup(selectedTutor.tutorAccountId, targetGroupId);
      const updatedTutors = await getTutorAvailabilityOverview();
      const targetGroup = tutorGroups.find((group) => group.id === targetGroupId);
      setTutors(updatedTutors);
      setNotice(
        `${selectedTutor.tutorName}'s availability is assigned to Tier ${targetGroup?.tier ?? ''}.`,
      );
    } catch (requestError) {
      setError(requestError.message || 'The availability could not be moved to that group.');
    } finally {
      setMovingAvailability(false);
    }
  };

  if (loading) {
    return (
      <section className={styles.page} aria-busy="true">
        <p className={styles.status} role="status">
          <LoaderCircle size={18} className={styles.spinner} aria-hidden="true" />
          Loading tutor schedules…
        </p>
      </section>
    );
  }

  return (
    <section className={styles.page} aria-labelledby="tutor-availability-overview-title">
      <header className={styles.heading}>
        <CalendarDays size={22} aria-hidden="true" />
        <div>
          <p className={styles.eyebrow}>
            {canSyncOffering ? 'Academic review' : 'Tutor operations'}
          </p>
          <h1 id="tutor-availability-overview-title">Tutor schedules</h1>
          <p>Review the two one-hour weekly lessons selected by each approved tutor.</p>
        </div>
      </header>

      {error && <p className={styles.error} role="alert">{error}</p>}
      {notice && <p className={styles.success} role="status">{notice}</p>}
      {!error && tutors.length === 0 && (
        <p className={styles.status}>No approved tutor accounts are available.</p>
      )}

      {tutors.length > 0 && (
        <div className={styles.layout}>
          <nav className={styles.tutorList} aria-label="Approved tutors">
            {tutors.map((tutor) => (
              <button
                type="button"
                key={tutor.tutorAccountId}
                className={`${styles.tutorButton}${selectedTutorId === tutor.tutorAccountId ? ` ${styles.selected}` : ''}`}
                aria-pressed={selectedTutorId === tutor.tutorAccountId}
                onClick={() => {
                  setGroupError('');
                  setSelectedTutorId(tutor.tutorAccountId);
                }}
              >
                <strong>{tutor.tutorName}</strong>
                <span>{formatOffering(tutor.offering)}</span>
                <small>
                  {tutor.weeklyAvailability.length === 2
                    ? '2 times selected'
                    : `${tutor.weeklyAvailability.length} times selected`}
                </small>
                {tutor.offering && !tutor.isModuleAssignmentActive && (
                  <small className={styles.assignmentWarning}>
                    Tutor offering needs activation
                  </small>
                )}
              </button>
            ))}
          </nav>

          {selectedTutor && (
            <article className={styles.schedulePanel}>
              <header className={styles.tutorHeading}>
                <div>
                  <p className={styles.eyebrow}>Approved subject or module</p>
                  <h2>{formatOffering(selectedTutor.offering)}</h2>
                  {selectedTutor.offering && (
                    <p>
                      {selectedTutor.offering.division} · {selectedTutor.offering.termType.replaceAll('_', ' ')} ·
                      {' '}{selectedTutor.offering.academicYear}
                    </p>
                  )}
                </div>
                {selectedTutor.assignedGroup && (
                  <span className={styles.tierBadge}>
                    Tier {selectedTutor.assignedGroup.tier}
                  </span>
                )}
              </header>

              {hasLegacyTimes && (
                <div className={styles.warning} role="status">
                  Some saved times use the previous 30-minute lesson length. The tutor
                  must select two one-hour times before those appear as scheduled lessons.
                  <ul>
                    {savedSlots.filter((slot) => !isOneHourSlot(slot)).map((slot) => (
                      <li key={`${slot.dayOfWeek}-${slot.startTime}`}>
                        {slot.dayOfWeek} {slot.startTime}–{slot.endTime}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {canSyncOffering &&
                selectedTutor.offering &&
                !selectedTutor.isModuleAssignmentActive && (
                <div className={styles.warning}>
                  <p>
                    This tutor's offering has no active module assignment.
                    Synchronize the approved assignment to make its group available
                    for registration.
                  </p>
                  <button
                    type="button"
                    className={styles.syncButton}
                    disabled={syncing}
                    onClick={handleSyncAssignment}
                  >
                    {syncing ? 'Synchronizing…' : 'Synchronize tutor offering'}
                  </button>
                </div>
              )}

              {selectedTutor.offering ? (
                <>
                  <div className={styles.selectionSummary}>
                    {currentSlots.length} of 2 one-hour lessons selected
                  </div>
                  <WeeklyAvailabilityPicker
                    value={gridSlots}
                    onChange={() => {}}
                    maxSelections={2}
                    distinctDaysOnly
                    readOnly
                  />
                  {canAssignAvailabilityGroup && currentSlots.length === 2 && (
                    <section className={styles.meetRoomPanel} aria-labelledby="availability-group-title">
                      <div>
                        <p className={styles.eyebrow}>Operations</p>
                        <h3 id="availability-group-title">Assign availability to a group</h3>
                        <p>Move the saved weekly schedule to the tutor’s intended offering and tier.</p>
                      </div>
                      {groupError && <p className={styles.error} role="alert">{groupError}</p>}
                      <label className={styles.roomSelect} htmlFor="availability-group-select">
                        Tutor group
                        <select
                          id="availability-group-select"
                          value={targetGroupIsAvailable ? targetGroupId : ''}
                          onChange={(event) => setTargetGroupId(event.target.value)}
                          disabled={isLoadingTutorGroups || movingAvailability || availableTutorGroups.length === 0}
                        >
                          <option value="">
                            {isLoadingTutorGroups ? 'Loading groups…' : 'Select a tutor group'}
                          </option>
                          {availableTutorGroups.map((group) => (
                            <option key={group.id} value={group.id}>
                              {group.courseCode} · {group.gradeOrLevel} · Tier {group.tier}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button
                        type="button"
                        className={styles.syncButton}
                        disabled={
                          !targetGroupId ||
                          !targetGroupIsAvailable ||
                          targetGroupId === groupId ||
                          movingAvailability ||
                          isLoadingTutorGroups
                        }
                        onClick={handleMoveAvailability}
                      >
                        {movingAvailability ? 'Moving availability…' : 'Move availability'}
                      </button>
                    </section>
                  )}
                  {selectedTutor.assignedGroup && currentSlots.length === 2 && (
                    <section className={styles.meetRoomPanel} aria-labelledby="class-room-title">
                      <div>
                        <p className={styles.eyebrow}>Shared room assignment</p>
                        <h3 id="class-room-title">Class Google Meet room</h3>
                        {selectedTutor.assignedGroup.assignedMeetUrl ? (
                          <a
                            href={selectedTutor.assignedGroup.assignedMeetUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Current room: {selectedTutor.assignedGroup.assignedMeetUrl}
                          </a>
                        ) : (
                          <p className={styles.warning}>
                            No room is assigned. Students cannot register for this group yet.
                          </p>
                        )}
                        {selectedTutor.assignedGroup.whatsappUrls?.[0] ? (
                          <a
                            href={selectedTutor.assignedGroup.whatsappUrls[0]}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Tutor WhatsApp group invite
                          </a>
                        ) : (
                          <p className={styles.warning}>
                            Operations must add this group’s WhatsApp invite before a room can be assigned.
                          </p>
                        )}
                      </div>
                      <label className={styles.roomSelect}>
                        Available shared rooms
                        <select
                          value={selectedMeetLinkId}
                          onChange={(event) => setSelectedMeetLinkId(event.target.value)}
                          disabled={loadingMeetLinks || savingMeetLink || selectedGroupMeetLinks.length === 0}
                        >
                          <option value="">
                            {loadingMeetLinks ? 'Loading rooms…' : 'Select an available room'}
                          </option>
                          {selectedGroupMeetLinks.map((link) => (
                            <option key={link.id} value={link.id}>
                              {link.name} · {link.url}
                            </option>
                          ))}
                        </select>
                      </label>
                      {!loadingMeetLinks &&
                        selectedGroupMeetLinks.length === 0 &&
                        selectedTutor.assignedGroup.whatsappUrls?.[0] && (
                        <p className={styles.warning}>
                          No shared room is free for this weekly schedule. Add another room
                          or adjust this tutor's availability.
                        </p>
                      )}
                      <button
                        type="button"
                        className={styles.syncButton}
                        disabled={!selectedMeetLinkId || savingMeetLink || loadingMeetLinks}
                        onClick={handleAssignMeetLink}
                      >
                        {savingMeetLink ? 'Assigning room…' : 'Assign room'}
                      </button>
                    </section>
                  )}
                </>
              ) : (
                <p className={styles.warning}>
                  This tutor must have exactly one active approved offering before a schedule can be set.
                </p>
              )}
            </article>
          )}
        </div>
      )}
    </section>
  );
}
