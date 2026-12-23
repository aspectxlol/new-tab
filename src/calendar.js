const CALENDAR_API_URL =
  "https://www.googleapis.com/calendar/v3/calendars/primary/events";

export class CalendarAuthError extends Error {
  constructor(message) {
    super(message);
    this.name = "CalendarAuthError";
  }
}

export class CalendarApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "CalendarApiError";
    this.status = status;
  }
}

export function getCalendarSetupIssue() {
  const chromeApi = globalThis.chrome;
  if (!chromeApi?.runtime?.getManifest) {
    return "extension";
  }
  const manifest = chromeApi.runtime.getManifest();
  if (!manifest.oauth2?.client_id) {
    return "configuration";
  }
  if (!chromeApi.identity) return "extension";
  return null;
}

function isValidAllDayDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

export function normalizeCalendarEvents(items) {
  if (!Array.isArray(items)) {
    throw new CalendarApiError("Google Calendar returned an invalid response.");
  }

  return items
    .filter(
      (event) =>
        event &&
        typeof event === "object" &&
        !Array.isArray(event),
    )
    .map((event) => {
      const start = event.start;
      if (!start || typeof start !== "object" || Array.isArray(start)) return null;

      if (typeof event.id !== "string" || !event.id.trim()) return null;
      if (
        typeof start.dateTime === "string" &&
        Number.isFinite(Date.parse(start.dateTime))
      ) {
        return {
          id: event.id,
          summary:
            typeof event.summary === "string" && event.summary.trim()
              ? event.summary.trim().slice(0, 160)
              : "Untitled event",
          start: start.dateTime,
          allDay: false,
        };
      }

      if (
        typeof start.date === "string" &&
        isValidAllDayDate(start.date)
      ) {
        return {
          id: event.id,
          summary:
            typeof event.summary === "string" && event.summary.trim()
              ? event.summary.trim().slice(0, 160)
              : "Untitled event",
          start: start.date,
          allDay: true,
        };
      }

      return null;
    })
    .filter(Boolean)
    .slice(0, 5);
}

function getAuthToken(interactive) {
  const chromeApi = globalThis.chrome;
  if (!chromeApi?.identity || !chromeApi?.runtime) {
    return Promise.reject(
      new CalendarAuthError("Google Calendar is only available in Chrome."),
    );
  }

  return new Promise((resolve, reject) => {
    chromeApi.identity.getAuthToken({ interactive }, (token) => {
      const error = chromeApi.runtime.lastError;
      if (error) {
        reject(new CalendarAuthError(error.message));
      } else if (typeof token !== "string" || !token) {
        reject(new CalendarAuthError("Google sign-in is required."));
      } else {
        resolve(token);
      }
    });
  });
}

function removeCachedToken(token) {
  return new Promise((resolve, reject) => {
    chrome.identity.removeCachedAuthToken({ token }, () => {
      const error = chrome.runtime.lastError;
      if (error) reject(new CalendarAuthError(error.message));
      else resolve();
    });
  });
}

async function requestEvents(token, signal) {
  const params = new URLSearchParams({
    maxResults: "5",
    orderBy: "startTime",
    singleEvents: "true",
    timeMin: new Date().toISOString(),
  });
  const response = await fetch(`${CALENDAR_API_URL}?${params}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal,
  });

  if (!response.ok) {
    throw new CalendarApiError(
      "Could not load Google Calendar events.",
      response.status,
    );
  }

  const data = await response.json();
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new CalendarApiError("Google Calendar returned an invalid response.");
  }
  return normalizeCalendarEvents(
    data.items === undefined ? [] : data.items,
  );
}

export async function loadCalendarEvents({ interactive = false, signal } = {}) {
  const token = await getAuthToken(interactive);
  try {
    return await requestEvents(token, signal);
  } catch (error) {
    if (error instanceof CalendarApiError && error.status === 401) {
      await removeCachedToken(token);
    }
    throw error;
  }
}

export function disconnectCalendar() {
  const chromeApi = globalThis.chrome;
  if (!chromeApi?.identity || !chromeApi?.runtime) {
    return Promise.reject(
      new CalendarAuthError("Google Calendar is only available in Chrome."),
    );
  }

  return new Promise((resolve, reject) => {
    chromeApi.identity.clearAllCachedAuthTokens(() => {
      const error = chromeApi.runtime.lastError;
      if (error) reject(new CalendarAuthError(error.message));
      else resolve();
    });
  });
}
