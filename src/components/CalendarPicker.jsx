import { useEffect, useRef } from "react";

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
  const detailsRef = useRef(null);
  const summaryRef = useRef(null);
  const selectedCount = calendars.filter((calendar) =>
    isSelected(calendar, calendarIds),
  ).length;

  useEffect(() => {
    function handlePointerDown(event) {
      if (
        detailsRef.current?.open &&
        !detailsRef.current.contains(event.target)
      ) {
        detailsRef.current.open = false;
      }
    }
    function handleKeyDown(event) {
      if (event.key === "Escape" && detailsRef.current?.open) {
        event.preventDefault();
        detailsRef.current.open = false;
        summaryRef.current?.focus();
      }
    }
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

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
    <details className="calendar-picker" ref={detailsRef}>
      <summary
        ref={summaryRef}
        className="calendar-picker-trigger"
        aria-label={`Calendars, ${selectedCount} of ${calendars.length} selected`}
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
        <div className="calendar-picker-list" role="group" aria-label="Available calendars">
          {calendars.map((calendar) => (
            <label key={calendar.id}>
              <input
                type="checkbox"
                checked={isSelected(calendar, calendarIds)}
                onChange={() => toggleCalendar(calendar.id)}
              />
              <span>{calendar.summary}</span>
            </label>
          ))}
        </div>
      </div>
    </details>
  );
}
