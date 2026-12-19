const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const START_HOUR = 8;
const END_HOUR = 22;

function formatTime(totalMinutes) {
  const hour = Math.floor(totalMinutes / 60);
  const minute = totalMinutes % 60;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export default function WeeklyAvailabilityPicker({
  value,
  onChange,
  slotDurationMinutes = 60,
  maxSelections = Number.POSITIVE_INFINITY,
  distinctDaysOnly = false,
  readOnly = false,
}) {
  const selected = new Set(value.map((slot) => `${slot.dayOfWeek}:${slot.startTime}`));
  const starts = Array.from(
    { length: ((END_HOUR - START_HOUR) * 60) / slotDurationMinutes },
    (_, index) => START_HOUR * 60 + index * slotDurationMinutes,
  );

  const toggleSlot = (dayOfWeek, start) => {
    const startTime = formatTime(start);
    const endTime = formatTime(start + slotDurationMinutes);
    const key = `${dayOfWeek}:${startTime}`;
    if (selected.has(key)) {
      onChange(value.filter((slot) => `${slot.dayOfWeek}:${slot.startTime}` !== key));
      return;
    }

    if (value.length >= maxSelections) return;
    if (distinctDaysOnly && value.some((slot) => slot.dayOfWeek === dayOfWeek)) return;

    onChange([...value, { dayOfWeek, startTime, endTime }]);
  };

  return (
    <div className="weekly-availability-scroll">
      <table className="weekly-availability-grid">
        <thead>
          <tr>
            <th scope="col">Time</th>
            {DAYS.map((day) => <th scope="col" key={day}>{day}</th>)}
          </tr>
        </thead>
        <tbody>
          {starts.map((start) => (
            <tr key={start}>
              <th scope="row">
                {formatTime(start)}–{formatTime(start + slotDurationMinutes)}
              </th>
              {DAYS.map((dayOfWeek) => {
                const startTime = formatTime(start);
                const isSelected = selected.has(`${dayOfWeek}:${startTime}`);
                const disabled = readOnly || (!isSelected && (
                  value.length >= maxSelections ||
                  (distinctDaysOnly && value.some((slot) => slot.dayOfWeek === dayOfWeek))
                ));
                const actionLabel = readOnly
                  ? isSelected ? 'Selected' : 'Not selected'
                  : isSelected ? 'Remove' : disabled ? 'Unavailable' : 'Add';
                return (
                  <td key={dayOfWeek}>
                    <button
                      type="button"
                      className={`weekly-availability-cell${isSelected ? ' is-selected' : ''}`}
                      disabled={disabled}
                      aria-pressed={isSelected}
                      aria-label={`${actionLabel} availability ${dayOfWeek} ${startTime}`}
                      onClick={() => toggleSlot(dayOfWeek, start)}
                    >
                      {isSelected ? 'Available' : '+'}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
