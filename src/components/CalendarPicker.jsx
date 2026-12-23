function isSelected(calendar, calendarIds) {
  return calendarIds === null
    ? calendar.selected
    : calendarIds.includes(calendar.id);
}

export default function CalendarPicker({
  calendars,
  calendarIds = null,
  onChange,
}) {
  const selectedCount = calendars.filter((calendar) =>
    isSelected(calendar, calendarIds),
  ).length;

  function toggleCalendar(calendarId) {
    const selected = new Set(
      calendars
        .filter((calendar) => isSelected(calendar, calendarIds))
        .map((calendar) => calendar.id),
    );
    if (selected.has(calendarId)) selected.delete(calendarId);
    else selected.add(calendarId);
    onChange([...selected]);
  }

  return (
    <details className="calendar-picker">
      <summary
        className="calendar-picker-trigger"
        aria-label={`Choose calendars, ${selectedCount} of ${calendars.length} selected`}
      >
        <span>Calendars</span>
        <span className="calendar-picker-count">
          {selectedCount}/{calendars.length}
        </span>
      </summary>
      <div className="calendar-picker-panel">
        <div className="calendar-picker-toolbar">
          <span>Show in agenda</span>
          <button
            type="button"
            onClick={() =>
              onChange(calendars.map((calendar) => calendar.id))
            }
          >
            All
          </button>
          <button type="button" onClick={() => onChange([])}>
            None
          </button>
        </div>
        <ul className="calendar-picker-list">
          {calendars.map((calendar) => (
            <li key={calendar.id}>
              <label>
                <input
                  type="checkbox"
                  checked={isSelected(calendar, calendarIds)}
                  onChange={() => toggleCalendar(calendar.id)}
                />
                <span>{calendar.summary}</span>
              </label>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}
