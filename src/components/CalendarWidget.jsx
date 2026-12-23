import { useEffect, useState } from "react";
import {
  CalendarApiError,
  CalendarAuthError,
  disconnectCalendar,
  getCalendarSetupIssue,
  loadCalendarEvents,
} from "../calendar";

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

function getErrorMessage(error) {
  if (error instanceof CalendarAuthError) {
    return "Google sign-in was cancelled or unavailable. Try connecting again.";
  }
  if (error instanceof CalendarApiError && error.status === 403) {
    return "Google Calendar access was denied. Check that the Calendar API is enabled.";
  }
  if (error instanceof CalendarApiError && error.status === 401) {
    return "Google sign-in expired. Connect again to continue.";
  }
  if (error instanceof CalendarApiError) {
    return "Couldn't load your calendar. Try again in a moment.";
  }
  return "Couldn't reach Google Calendar. Check your connection and try again.";
}

export default function CalendarWidget() {
  const setupIssue = getCalendarSetupIssue();
  const [status, setStatus] = useState(() => {
    if (setupIssue === "configuration") return "setup";
    if (setupIssue === "extension") return "unavailable";
    return "checking";
  });
  const [events, setEvents] = useState([]);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (setupIssue) return undefined;
    const controller = new AbortController();
    loadCalendarEvents({ signal: controller.signal })
      .then((upcomingEvents) => {
        if (controller.signal.aborted) return;
        setEvents(upcomingEvents);
        setStatus("ready");
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        if (error instanceof CalendarAuthError) {
          setStatus("disconnected");
          return;
        }
        setErrorMessage(getErrorMessage(error));
        setStatus(
          error instanceof CalendarApiError && error.status === 401
            ? "disconnected"
            : "error",
        );
      });
    return () => controller.abort();
  }, [setupIssue]);

  async function refresh(interactive = false) {
    setStatus("loading");
    setErrorMessage("");
    try {
      const upcomingEvents = await loadCalendarEvents({ interactive });
      setEvents(upcomingEvents);
      setStatus("ready");
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
      setStatus(
        error instanceof CalendarAuthError ||
          (error instanceof CalendarApiError && error.status === 401)
          ? "disconnected"
          : "error",
      );
    }
  }

  async function disconnect() {
    setStatus("loading");
    setErrorMessage("");
    try {
      await disconnectCalendar();
      setEvents([]);
      setStatus("disconnected");
    } catch (error) {
      setErrorMessage("Couldn't disconnect Google Calendar. Try again.");
      setStatus("error");
    }
  }

  return (
    <section className="calendar-section" aria-labelledby="calendar-heading">
      <div className="calendar-heading">
        <span className="calendar-mark" aria-hidden="true">
          <span />
        </span>
        <div>
          <h2 id="calendar-heading">Your day</h2>
          <p>
            {new Intl.DateTimeFormat(undefined, {
              weekday: "long",
              month: "long",
              day: "numeric",
            }).format(new Date())}
          </p>
        </div>
        {status === "ready" && (
          <div className="calendar-actions">
            <button
              className="calendar-action"
              type="button"
              onClick={() => refresh()}
              disabled={status === "loading"}
            >
              Refresh
            </button>
            <button
              className="calendar-action"
              type="button"
              onClick={disconnect}
              disabled={status === "loading"}
            >
              Disconnect
            </button>
          </div>
        )}
      </div>

      <div
        className="calendar-content"
        aria-live="polite"
        aria-busy={status === "loading" || status === "checking"}
      >
        {status === "setup" && (
          <p className="calendar-message">
            Add a Google OAuth client ID to enable calendar access. See
            “Enable Google Calendar” in the README.
          </p>
        )}
        {status === "unavailable" && (
          <p className="calendar-message">
            Load Elsewhere as a Chrome extension to connect Google Calendar.
          </p>
        )}
        {(status === "disconnected" || status === "checking") && (
          <div className="calendar-connect-row">
            <p className="calendar-message">
              {errorMessage ||
                "Read-only access to your upcoming events. Calendar details stay on this device."}
            </p>
            {status === "disconnected" && (
              <button
                className="calendar-connect"
                type="button"
                onClick={() => refresh(true)}
              >
                Connect Google Calendar
              </button>
            )}
          </div>
        )}
        {(status === "loading" || status === "checking") && (
          <p className="calendar-message" role="status">
            {status === "checking"
              ? "Checking calendar connection..."
              : "Loading events..."}
          </p>
        )}
        {status === "ready" &&
          (events.length ? (
            <ul className="calendar-events">
              {events.map((event) => (
                <li className="calendar-event" key={event.id}>
                  <time>{formatEventStart(event)}</time>
                  <span>{event.summary}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="calendar-message">Nothing coming up. Your day is clear.</p>
          ))}
        {status === "error" && (
          <div className="calendar-error" role="alert">
            <p>{errorMessage}</p>
            <button
              className="calendar-action"
              type="button"
              onClick={() => refresh()}
            >
              Try again
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
