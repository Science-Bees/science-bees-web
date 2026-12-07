import { ExternalLink } from 'lucide-react';
import { TUTOR_DAYS, TUTOR_TIME_SLOTS } from '../../entities/tutor/lib/tutorData.js';

export default function TutorAvailabilityGrid({
  tutor,
  availability,
  classSlots = [],
  readOnly = false,
  onToggleSlot,
}) {
  return (
    <div className="portal-timetable-scroll">
      <table className="portal-timetable">
        <thead>
          <tr>
            <th scope="col">Time</th>
            {TUTOR_DAYS.map((day) => <th scope="col" key={day}>{day}</th>)}
          </tr>
        </thead>
        <tbody>
          {TUTOR_TIME_SLOTS.map((startTime) => {
            const [hour, minute] = startTime.split(':').map(Number);
            const totalMinutes = hour * 60 + minute + 30;
            const endTime = `${String(Math.floor(totalMinutes / 60)).padStart(2, '0')}:${String(totalMinutes % 60).padStart(2, '0')}`;
            return (
              <tr key={startTime}>
                <th scope="row">{startTime}–{endTime}</th>
                {TUTOR_DAYS.map((day, dayIndex) => {
                  const classSlot = classSlots.find(
                    (slot) => slot.day === dayIndex && slot.startTime <= startTime && slot.endTime > startTime
                  );
                  const isClassContinuation = classSlot && classSlot.startTime !== startTime;
                  const isAvailable = availability.some(
                    (slot) => slot.tutorId === tutor.id && slot.day === dayIndex && slot.startTime === startTime
                  );
                  return (
                    <td key={day}>
                      {classSlot && isClassContinuation ? (
                        <span className="portal-timetable-available portal-timetable-continuation">
                          Class continues
                        </span>
                      ) : classSlot ? (
                        <a
                          className="portal-timetable-class"
                          href={classSlot.meetLink}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`Join ${classSlot.subject} class on ${day} at ${startTime}`}
                        >
                          <span>{classSlot.subject}</span>
                          <small>{startTime}–{classSlot.endTime}</small>
                          <ExternalLink size={13} aria-hidden="true" />
                        </a>
                      ) : readOnly ? (
                        availability
                          .filter((slot) => slot.day === dayIndex && slot.startTime === startTime)
                          .map((slot) => <span className="portal-timetable-available" key={slot.tutorId}>{slot.tutorName}</span>)
                      ) : (
                        <button
                          type="button"
                          className={`portal-timetable-slot${isAvailable ? ' is-available' : ''}`}
                          aria-pressed={isAvailable}
                          aria-label={`${isAvailable ? 'Remove' : 'Add'} availability for ${day} ${startTime}`}
                          onClick={() => onToggleSlot({
                            tutorId: tutor.id,
                            tutorName: tutor.name,
                            division: tutor.division,
                            subject: tutor.subject,
                            day: dayIndex,
                            startTime,
                          })}
                        >
                          {isAvailable ? 'Available' : '+'}
                        </button>
                      )}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
