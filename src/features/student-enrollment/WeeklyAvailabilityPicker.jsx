const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const START_HOUR = 8;
const END_HOUR = 22;

function formatTime(totalMinutes) {
  const hour = Math.floor(totalMinutes / 60);
  const minute = totalMinutes % 60;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export default function WeeklyAvailabilityPicker({ value, onChange }) {
  const selected = new Set(value.map((slot) => `${slot.day}:${slot.startTime}`));
  const starts = Array.from(
    { length: (END_HOUR - START_HOUR) * 2 },
    (_, index) => START_HOUR * 60 + index * 30,
  );

  const toggleSlot = (day, start) => {
    const startTime = formatTime(start);
    const endTime = formatTime(start + 30);
    const key = `${day}:${startTime}`;
    onChange(
      selected.has(key)
        ? value.filter((slot) => `${slot.day}:${slot.startTime}` !== key)
        : [...value, { day, startTime, endTime }],
    );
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
              <th scope="row">{formatTime(start)}–{formatTime(start + 30)}</th>
              {DAYS.map((day) => {
                const startTime = formatTime(start);
                const isSelected = selected.has(`${day}:${startTime}`);
                return (
                  <td key={day}>
                    <button
                      type="button"
                      className={`weekly-availability-cell${isSelected ? ' is-selected' : ''}`}
                      aria-pressed={isSelected}
                      aria-label={`${isSelected ? 'Remove' : 'Add'} availability ${day} ${startTime}`}
                      onClick={() => toggleSlot(day, start)}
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
