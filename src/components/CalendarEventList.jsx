function formatEventStart(event) {
  const date = event.allDay
    ? new Date(`${event.start}T12:00:00`)
    : new Date(event.start);
  const today = new Date();
  const isToday =
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate();
  const day = isToday
    ? "Today"
    : new Intl.DateTimeFormat(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
      }).format(date);
  const time = event.allDay
    ? "All day"
    : new Intl.DateTimeFormat(undefined, {
        hour: "numeric",
        minute: "2-digit",
      }).format(date);

  return `${day} · ${time}`;
}

export default function CalendarEventList({ events }) {
  return (
    <ul className="calendar-events" aria-label="Upcoming events">
      {events.map((event) => (
        <li
          className="calendar-event"
          key={`${event.calendarId}:${event.id}`}
          style={
            event.color
              ? { "--calendar-event-color": event.color }
              : undefined
          }
        >
          <time dateTime={event.start}>{formatEventStart(event)}</time>
          <div className="calendar-event-details">
            <span>{event.summary}</span>
            <small>{event.calendarName}</small>
          </div>
        </li>
      ))}
    </ul>
  );
}
