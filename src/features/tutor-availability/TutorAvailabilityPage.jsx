import { useEffect, useState } from 'react';
import { CalendarDays, CheckCircle2, LoaderCircle } from 'lucide-react';
import { getMyTutorTeachingSetup, saveMyTutorAvailability } from '@entities/tutor-availability';
import { WeeklyAvailabilityPicker } from '@shared/ui';
import styles from './TutorAvailabilityPage.module.css';

function formatOffering(offering) {
  return [offering.code, offering.name, offering.gradeOrLevel]
    .filter(Boolean)
    .join(' · ');
}

function isOneHourSlot(slot) {
  const [startHour, startMinute] = slot.startTime.split(':').map(Number);
  const [endHour, endMinute] = slot.endTime.split(':').map(Number);
  return startMinute === 0 &&
    endHour * 60 + endMinute - (startHour * 60 + startMinute) === 60;
}

export default function TutorAvailabilityPage() {
  const [setup, setSetup] = useState(null);
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [legacySchedule, setLegacySchedule] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    getMyTutorTeachingSetup(controller.signal)
      .then((result) => {
        setSetup(result);
        const savedSlots = result.weeklyAvailability || [];
        setLegacySchedule(savedSlots.some((slot) => !isOneHourSlot(slot)));
        setSlots(savedSlots.filter(isOneHourSlot).map((slot) => ({
          dayOfWeek: slot.dayOfWeek,
          startTime: slot.startTime,
          endTime: slot.endTime,
        })));
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) setError(requestError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const handleSave = async () => {
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const result = await saveMyTutorAvailability(slots);
      setSetup(result);
      setSlots((result.weeklyAvailability || []).map((slot) => ({
        dayOfWeek: slot.dayOfWeek,
        startTime: slot.startTime,
        endTime: slot.endTime,
      })));
      setLegacySchedule(false);
      setNotice(
        result.assignedGroup?.assignedMeetUrl && result.assignedGroup?.whatsappUrls?.length
          ? 'Your availability, meeting room, and WhatsApp group are ready.'
          : 'Your availability is saved. Operations must add your WhatsApp group invite and an Academic Head must assign a shared meeting room before students can book this group.',
      );
    } catch (requestError) {
      setError(requestError.message || 'Your availability could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <section className={styles.page} aria-busy="true">
        <p className={styles.status} role="status">
          <LoaderCircle size={18} className={styles.spinner} aria-hidden="true" />
          Loading your approved offering…
        </p>
      </section>
    );
  }

  if (error && !setup) {
    return (
      <section className={styles.page} aria-labelledby="tutor-availability-title">
        <header className={styles.heading}>
          <CalendarDays size={22} aria-hidden="true" />
          <div>
            <p className={styles.eyebrow}>Tutor setup</p>
            <h1 id="tutor-availability-title">Weekly availability</h1>
          </div>
        </header>
        <p className={styles.error} role="alert">{error}</p>
      </section>
    );
  }

  const isConfigured = Boolean(setup?.assignedGroup && slots.length === 2);

  return (
    <section className={styles.page} aria-labelledby="tutor-availability-title">
      <header className={styles.heading}>
        <CalendarDays size={22} aria-hidden="true" />
        <div>
          <p className={styles.eyebrow}>Tutor setup</p>
          <h1 id="tutor-availability-title">Choose your weekly availability</h1>
        </div>
      </header>

      <article className={styles.offeringCard}>
        <div>
          <p className={styles.eyebrow}>Your approved subject or module</p>
          <h2>{formatOffering(setup.offering)}</h2>
          <p>
            {setup.offering.division} · {setup.offering.termType.replaceAll('_', ' ')} ·
            {' '}{setup.offering.academicYear}
          </p>
        </div>
        {setup.assignedGroup ? (
          <span className={styles.tierBadge}>
            Tier {setup.assignedGroup.tier}
          </span>
        ) : (
          <span className={styles.pendingBadge}>Group setup pending</span>
        )}
      </article>

      <div className={styles.instructions}>
        <h2>Select two one-hour lessons</h2>
        <p>
          Choose one lesson on each of two different days. Times are South African
          local time (08:00–22:00). Your selected times will become your group's
          weekly schedule. An Academic Head will assign a shared Google Meet room
          after your times are saved.
        </p>
        {setup.assignedGroup ? (
          <p>
            Saving will update the schedule for your existing Tier {setup.assignedGroup.tier} group.
          </p>
        ) : (
          <p>
            Saving creates a group for this offering in the next available tier.
            Any existing group assignments will remain unchanged.
          </p>
        )}
      </div>

      <div className={styles.selectionSummary} role="status">
        {slots.length} of 2 weekly lessons selected
      </div>
      {legacySchedule && (
        <p className={styles.warning} role="status">
          Your saved times use the previous 30-minute lesson length. Select two
          one-hour lessons to update your group schedule.
        </p>
      )}
      {!setup.isModuleAssignmentActive && (
        <p className={styles.warning} role="status">
          Your approved offering is not marked active for your tutor account.
          Save your two lesson times to sync the assignment and make the group
          available for student registration.
        </p>
      )}
      <WeeklyAvailabilityPicker
        value={slots}
        onChange={setSlots}
        maxSelections={2}
        distinctDaysOnly
      />

      {error && <p className={styles.error} role="alert">{error}</p>}
      {notice && (
        <p className={styles.success} role="status">
          <CheckCircle2 size={17} aria-hidden="true" />
          {notice}
        </p>
      )}
      {setup.assignedGroup?.whatsappUrls?.[0] && (
        <a
          className={styles.groupLink}
          href={setup.assignedGroup.whatsappUrls[0]}
          target="_blank"
          rel="noreferrer"
        >
          Open your tutor WhatsApp group invite
        </a>
      )}

      <footer className={styles.footer}>
        <button
          type="button"
          className={styles.saveButton}
          disabled={slots.length !== 2 || saving}
          onClick={handleSave}
        >
          {saving ? (
            <>
              <LoaderCircle size={17} className={styles.spinner} aria-hidden="true" />
              Saving…
            </>
          ) : isConfigured ? 'Update availability' : 'Save availability and set up group'}
        </button>
      </footer>
    </section>
  );
}
