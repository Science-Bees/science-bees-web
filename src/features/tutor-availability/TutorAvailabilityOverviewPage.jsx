import { useEffect, useMemo, useState } from 'react';
import { CalendarDays } from 'lucide-react';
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
import {
  Alert,
  Button,
  EmptyState,
  Select,
  Skeleton,
  StatusBadge,
  WeeklyAvailabilityPicker,
} from '@shared/ui';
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
      <section className={styles.page} aria-busy="true" aria-label="Loading tutor schedules">
        <Skeleton height="2rem" width="40%" />
        <Skeleton height="8rem" />
        <Skeleton height="18rem" />
      </section>
    );
  }

  return (
    <section className={styles.page} aria-labelledby="tutor-availability-overview-title">
      <header className={styles.heading}>
        <div>
          <p className={styles.eyebrow}>
            {canSyncOffering ? 'Academic review' : 'Tutor operations'}
          </p>
          <h1 id="tutor-availability-overview-title">Tutor schedules</h1>
          <p>Review the two one-hour weekly lessons selected by each approved tutor.</p>
        </div>
      </header>

      {error && <Alert tone="danger">{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}
      {!error && tutors.length === 0 && (
        <EmptyState
          icon={<CalendarDays size={22} />}
          title="No approved tutor schedules"
          description="Approved tutor accounts with schedules will appear here."
        />
      )}

      {tutors.length > 0 && (
        <div className={styles.layout}>
          <nav className={styles.tutorList} aria-label="Approved tutors">
            {tutors.map((tutor) => (
              <Button
                type="button"
                variant="secondary"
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
              </Button>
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
                  <StatusBadge status="info">
                    Tier {selectedTutor.assignedGroup.tier}
                  </StatusBadge>
                )}
              </header>

              {hasLegacyTimes && (
                <Alert tone="warning">
                  Some saved times use the previous 30-minute lesson length. The tutor
                  must select two one-hour times before those appear as scheduled lessons.
                  <ul>
                    {savedSlots.filter((slot) => !isOneHourSlot(slot)).map((slot) => (
                      <li key={`${slot.dayOfWeek}-${slot.startTime}`}>
                        {slot.dayOfWeek} {slot.startTime}–{slot.endTime}
                      </li>
                    ))}
                  </ul>
                </Alert>
              )}
              {canSyncOffering &&
                selectedTutor.offering &&
                !selectedTutor.isModuleAssignmentActive && (
                <Alert tone="warning">
                  <p>
                    This tutor's offering has no active module assignment.
                    Synchronize the approved assignment to make its group available
                    for registration.
                  </p>
                  <Button
                    variant="primary"
                    className={styles.syncButton}
                    disabled={syncing}
                    loading={syncing}
                    onClick={handleSyncAssignment}
                  >
                    Synchronize tutor offering
                  </Button>
                </Alert>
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
                      {groupError && <Alert tone="danger">{groupError}</Alert>}
                      <label className={styles.roomSelect} htmlFor="availability-group-select">
                        Tutor group
                        <Select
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
                        </Select>
                      </label>
                      {isLoadingTutorGroups && (
                        <div role="status" aria-label="Loading available tutor groups">
                          <Skeleton height="1rem" width="70%" />
                        </div>
                      )}
                      <Button
                        variant="primary"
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
                      </Button>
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
                          <Alert tone="warning">
                            No room is assigned. Students cannot register for this group yet.
                          </Alert>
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
                          <Alert tone="warning">
                            Operations must add this group’s WhatsApp invite before a room can be assigned.
                          </Alert>
                        )}
                      </div>
                      <label className={styles.roomSelect}>
                        Available shared rooms
                        <Select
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
                        </Select>
                      </label>
                      {loadingMeetLinks && (
                        <div role="status" aria-label="Loading available shared rooms">
                          <Skeleton height="1rem" width="70%" />
                        </div>
                      )}
                      {!loadingMeetLinks &&
                        selectedGroupMeetLinks.length === 0 &&
                        selectedTutor.assignedGroup.whatsappUrls?.[0] && (
                        <Alert tone="warning">
                          No shared room is free for this weekly schedule. Add another room
                          or adjust this tutor's availability.
                        </Alert>
                      )}
                      <Button
                        variant="primary"
                        className={styles.syncButton}
                        disabled={!selectedMeetLinkId || savingMeetLink || loadingMeetLinks}
                        onClick={handleAssignMeetLink}
                      >
                        {savingMeetLink ? 'Assigning room…' : 'Assign room'}
                      </Button>
                    </section>
                  )}
                </>
              ) : (
                <Alert tone="warning">
                  This tutor must have exactly one active approved offering before a schedule can be set.
                </Alert>
              )}
            </article>
          )}
        </div>
      )}
    </section>
  );
}
