import { TUTOR_DAYS } from '../../entities/tutor/lib/tutorData.js';

function escapeCalendarText(value) {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function compactDate(date) {
  return `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
}

function nextWeekday(dayIndex) {
  const date = new Date();
  const todayIndex = (date.getDay() + 6) % 7;
  let daysAhead = (dayIndex - todayIndex + 7) % 7;
  if (daysAhead === 0) daysAhead = 7;
  date.setDate(date.getDate() + daysAhead);
  return date;
}

function makeEvent({ date, startTime, endTime, summary, description, days, reminder = true, transparent = false }) {
  const [startHour, startMinute] = startTime.split(':').map(Number);
  const [endHour, endMinute] = endTime.split(':').map(Number);
  const eventDate = new Date(date);
  const endDate = new Date(date);
  eventDate.setHours(startHour, startMinute, 0, 0);
  endDate.setHours(endHour, endMinute, 0, 0);
  const recurrence = days?.length
    ? `RRULE:FREQ=WEEKLY;BYDAY=${days.map((day) => ['MO', 'TU', 'WE', 'TH', 'FR', 'SA'][day]).join(',')}`
    : '';
  return [
    'BEGIN:VEVENT',
    `UID:${crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`}@sciencebees.local`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')}`,
    `DTSTART:${compactDate(eventDate)}T${startTime.replace(':', '')}00`,
    `DTEND:${compactDate(endDate)}T${endTime.replace(':', '')}00`,
    `SUMMARY:${escapeCalendarText(summary)}`,
    `DESCRIPTION:${escapeCalendarText(description)}`,
    recurrence,
    transparent ? 'TRANSP:TRANSPARENT' : '',
    ...(reminder ? [
      'BEGIN:VALARM',
      'TRIGGER:-PT1H',
      'ACTION:DISPLAY',
      'DESCRIPTION:Science Bees class starts in one hour',
      'END:VALARM',
    ] : []),
    'END:VEVENT',
  ].filter(Boolean).join('\r\n');
}

export function downloadTutorCalendar(resources, promoDays, tutor, availability = []) {
  const classes = resources
    .filter((resource) => resource.tutorName === tutor.name &&
      resource.division === tutor.division &&
      resource.subject === tutor.subject)
    .flatMap((resource) => {
      const match = resource.timetable.match(/^(.+?)\s*[•·]\s*(\d{1,2}:\d{2})\s*[–-]\s*(\d{1,2}:\d{2})$/);
      if (!match) return [];
      const days = match[1].split(/\s*&\s*|,\s*/).flatMap((dayName) => {
        const index = TUTOR_DAYS.findIndex((day) => day.slice(0, 3).toLowerCase() === dayName.trim().slice(0, 3).toLowerCase());
        return index < 0 ? [] : [index];
      });
      if (days.length === 0) return [];
      const startDay = Math.min(...days);
      const sortedDays = [...new Set(days)].sort((a, b) => a - b);
      return [makeEvent({
        date: nextWeekday(startDay),
        startTime: match[2].padStart(5, '0'),
        endTime: match[3].padStart(5, '0'),
        summary: `Science Bees class — ${resource.subject}`,
        description: `Join Google Meet: ${resource.meetLink}`,
        days: sortedDays,
      })];
    });

  const promoEvents = promoDays
    .filter((promo) => promo.tutorId === tutor.id)
    .map((promo) => makeEvent({
      date: new Date(`${promo.date}T12:00:00`),
      startTime: promo.startTime,
      endTime: promo.endTime,
      summary: `Free Science Bees promo class — ${promo.subject}`,
      description: `Join Google Meet: ${promo.meetLink}`,
    }));

  const availabilityEvents = availability
    .filter((slot) => slot.tutorId === tutor.id)
    .map((slot) => {
      const [hour, minute] = slot.startTime.split(':').map(Number);
      const endMinutes = hour * 60 + minute + 30;
      const endTime = `${String(Math.floor(endMinutes / 60)).padStart(2, '0')}:${String(endMinutes % 60).padStart(2, '0')}`;
      return makeEvent({
        date: nextWeekday(slot.day),
        startTime: slot.startTime,
        endTime,
        summary: `Science Bees tutor availability — ${tutor.subject}`,
        description: 'Availability only; this is not a confirmed class booking.',
        days: [slot.day],
        reminder: false,
        transparent: true,
      });
    });

  const calendar = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Science Bees//Tutor Calendar//EN',
    'CALSCALE:GREGORIAN',
    ...availabilityEvents,
    ...classes,
    ...promoEvents,
    'END:VCALENDAR',
  ].join('\r\n');
  const url = URL.createObjectURL(new Blob([calendar], { type: 'text/calendar;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'science-bees-tutor-calendar.ics';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
