import CalendarEventList from "./CalendarEventList";

export default function CalendarContent({
  status,
  errorMessage,
  hasAgenda,
  settingsReady,
  calendars,
  selectedCalendarCount,
  events,
  unavailableCalendars,
  onConnect,
  onRetry,
  onDisconnect,
}) {
  const showAgenda =
    hasAgenda && ["loading", "ready", "error"].includes(status);

  return (
    <div
      className="calendar-content"
      aria-live="polite"
      aria-busy={status === "loading" || status === "checking"}
    >
      {status === "setup" && (
        <p className="calendar-message">
          Add a Google OAuth client ID to enable calendar access. See “Enable
          Google Calendar and Tasks” in DEVELOPER_GUIDE.md.
        </p>
      )}
      {status === "unavailable" && (
        <p className="calendar-message">
          Load Elsewhere as a Chrome extension to connect Google Calendar.
        </p>
      )}
      {status === "settings-error" && (
        <p className="calendar-message" role="alert">
          {errorMessage}
        </p>
      )}
      {status === "disconnected" && (
        <div className="calendar-connect-row">
          <p className="calendar-message">
            {errorMessage ||
              "Read-only access to your selected calendars. Event details are cached briefly in memory, not saved to storage."}
          </p>
          <button
            className="calendar-connect"
            type="button"
            onClick={onConnect}
          >
            Connect Google Calendar
          </button>
        </div>
      )}
      {status === "checking" && (
        <p className="calendar-message" role="status">
          {settingsReady
            ? "Checking calendar connection…"
            : "Loading saved calendar preferences…"}
        </p>
      )}
      {status === "loading" && !hasAgenda && (
        <div
          className="calendar-skeleton"
          role="status"
          aria-label="Loading upcoming events"
        >
          <span className="sr-only">Loading upcoming events</span>
          {Array.from({ length: 3 }, (_, index) => (
            <div
              className="calendar-skeleton-row"
              key={index}
              aria-hidden="true"
            >
              <span className="calendar-skeleton-line calendar-skeleton-time" />
              <span className="calendar-skeleton-details">
                <span className="calendar-skeleton-line calendar-skeleton-title" />
                <span className="calendar-skeleton-line calendar-skeleton-calendar" />
              </span>
            </div>
          ))}
        </div>
      )}
      {showAgenda &&
        (calendars.length === 0 ? (
          <p className="calendar-message">
            No calendars are available for this account.
          </p>
        ) : selectedCalendarCount === 0 ? (
          <p className="calendar-message">
            No calendars selected. Choose calendars to include in your agenda.
          </p>
        ) : unavailableCalendars.length > 0 && events.length === 0 ? (
          <p className="calendar-message">
            Events couldn’t be loaded from your selected calendars.
          </p>
        ) : events.length ? (
          <CalendarEventList events={events} />
        ) : (
          <p className="calendar-message">
            Nothing coming up. Your day is clear.
          </p>
        ))}
      {showAgenda && unavailableCalendars.length > 0 && (
        <p className="calendar-warning" role="alert">
          Couldn’t read events from {unavailableCalendars.join(", ")}. You can
          hide those calendars from the Calendars menu.
        </p>
      )}
      {status === "error" && (
        <div className="calendar-error" role="alert">
          <p>{errorMessage}</p>
          <div className="calendar-error-actions">
            <button
              className="calendar-action"
              type="button"
              onClick={onRetry}
            >
              Try again
            </button>
            <button
              className="calendar-action"
              type="button"
              onClick={onDisconnect}
            >
              Disconnect
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
