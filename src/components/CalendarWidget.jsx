import { useEffect, useState } from "react";
import {
  CalendarApiError,
  CalendarAuthError,
  disconnectCalendar,
  getCachedCalendarAgenda,
  getCalendarSetupIssue,
  loadCalendarAgenda,
} from "../calendar";
import CalendarContent from "./CalendarContent";
import CalendarPicker from "./CalendarPicker";

function getErrorMessage(error) {
  if (error instanceof CalendarAuthError) {
    return "Google sign-in was cancelled or unavailable. Try connecting again.";
  }
  if (error instanceof CalendarApiError && error.status === 403) {
    return "Google Calendar access was denied. Check that the API is enabled and approve the requested read-only access.";
  }
  if (error instanceof CalendarApiError && error.status === 401) {
    return "Google sign-in expired. Connect again to continue.";
  }
  if (error instanceof CalendarApiError) {
    return "Couldn't load your calendar. Try again in a moment.";
  }
  return "Couldn't reach Google Calendar. Check your connection and try again.";
}

function getFailureStatus(error) {
  return error instanceof CalendarAuthError ||
    (error instanceof CalendarApiError && error.status === 401)
    ? "disconnected"
    : "error";
}

export default function CalendarWidget({
  calendarIds,
  onCalendarIdsChange,
  settingsReady,
  settingsLoadFailed,
}) {
  const setupIssue = getCalendarSetupIssue();
  const [status, setStatus] = useState(() => {
    if (setupIssue === "configuration") return "setup";
    if (setupIssue === "extension") return "unavailable";
    return "checking";
  });
  const [calendars, setCalendars] = useState([]);
  const [events, setEvents] = useState([]);
  const [unavailableCalendars, setUnavailableCalendars] = useState([]);
  const [errorMessage, setErrorMessage] = useState("");
  const [hasAgenda, setHasAgenda] = useState(false);

  useEffect(() => {
    if (setupIssue) return undefined;
    if (settingsLoadFailed) {
      setErrorMessage(
        "Saved settings couldn't be loaded. Reload this tab before changing calendars.",
      );
      setStatus("settings-error");
      return undefined;
    }
    if (!settingsReady) return undefined;

    const cached = getCachedCalendarAgenda(calendarIds);
    if (cached) {
      setCalendars(cached.agenda.calendars);
      setEvents(cached.agenda.events);
      setUnavailableCalendars(cached.agenda.unavailableCalendars);
      setHasAgenda(true);
    } else {
      setCalendars([]);
      setEvents([]);
      setUnavailableCalendars([]);
      setHasAgenda(false);
    }
    setErrorMessage("");
    setStatus(cached && !cached.isStale ? "ready" : "loading");

    const controller = new AbortController();
    loadCalendarAgenda({
      selectedCalendarIds: calendarIds,
      signal: controller.signal,
    })
      .then((agenda) => {
        if (controller.signal.aborted) return;
        setCalendars(agenda.calendars);
        setEvents(agenda.events);
        setUnavailableCalendars(agenda.unavailableCalendars);
        setHasAgenda(true);
        setStatus("ready");
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        if (error instanceof CalendarAuthError) {
          setCalendars([]);
          setEvents([]);
          setUnavailableCalendars([]);
          setHasAgenda(false);
          setStatus("disconnected");
          return;
        }
        if (error instanceof CalendarApiError && error.status === 401) {
          setCalendars([]);
          setEvents([]);
          setUnavailableCalendars([]);
          setHasAgenda(false);
        }
        setErrorMessage(getErrorMessage(error));
        setStatus(getFailureStatus(error));
      });
    return () => controller.abort();
  }, [calendarIds, settingsLoadFailed, settingsReady, setupIssue]);

  async function refresh(interactive = false) {
    if (!settingsReady || settingsLoadFailed) return;
    setStatus("loading");
    setErrorMessage("");
    try {
      const agenda = await loadCalendarAgenda({
        selectedCalendarIds: calendarIds,
        interactive,
        forceRefresh: true,
      });
      setCalendars(agenda.calendars);
      setEvents(agenda.events);
      setUnavailableCalendars(agenda.unavailableCalendars);
      setHasAgenda(true);
      setStatus("ready");
    } catch (error) {
      if (getFailureStatus(error) === "disconnected") {
        setCalendars([]);
        setEvents([]);
        setUnavailableCalendars([]);
        setHasAgenda(false);
      }
      setErrorMessage(getErrorMessage(error));
      setStatus(getFailureStatus(error));
    }
  }

  async function disconnect() {
    setStatus("loading");
    setErrorMessage("");
    try {
      await disconnectCalendar();
      setEvents([]);
      setCalendars([]);
      setUnavailableCalendars([]);
      setHasAgenda(false);
      setStatus("disconnected");
    } catch {
      setErrorMessage("Couldn't disconnect Google Calendar. Try again.");
      setStatus("error");
    }
  }

  const selectedCalendarCount = calendars.filter(
    (calendar) =>
      calendarIds === null
        ? calendar.selected
        : calendarIds.includes(calendar.id),
  ).length;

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
        {calendars.length > 0 &&
          status !== "disconnected" &&
          status !== "settings-error" && (
            <div className="calendar-actions">
              <CalendarPicker
                calendars={calendars}
                calendarIds={calendarIds}
                onChange={onCalendarIdsChange}
              />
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

      <CalendarContent
        status={status}
        errorMessage={errorMessage}
        hasAgenda={hasAgenda}
        settingsReady={settingsReady}
        calendars={calendars}
        selectedCalendarCount={selectedCalendarCount}
        events={events}
        unavailableCalendars={unavailableCalendars}
        onConnect={() => refresh(true)}
        onRetry={() => refresh()}
        onDisconnect={disconnect}
      />
    </section>
  );
}
