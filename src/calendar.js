const CALENDAR_API_URL = "https://www.googleapis.com/calendar/v3";
const MAX_AGENDA_EVENTS = 5;
const MAX_CONCURRENT_CALENDARS = 5;
const CALENDAR_CACHE_STALE_TIME_MS = 5 * 60 * 1000;
const MAX_CACHED_CALENDARS = 50;
let calendarListCache;
const calendarEventsCache = new Map();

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

function isCacheEntryStale(entry) {
  return Date.now() - entry.cachedAt >= CALENDAR_CACHE_STALE_TIME_MS;
}

function getCachedCalendarList() {
  if (!calendarListCache) return null;
  return {
    calendars: calendarListCache.calendars,
    isStale: isCacheEntryStale(calendarListCache),
  };
}

function cacheCalendarList(calendars) {
  calendarListCache = { calendars, cachedAt: Date.now() };
}

function getCachedCalendarEvents(calendarId) {
  const cached = calendarEventsCache.get(calendarId);
  if (!cached) return null;
  calendarEventsCache.delete(calendarId);
  calendarEventsCache.set(calendarId, cached);
  return {
    ...cached,
    isStale: isCacheEntryStale(cached),
  };
}

function cacheCalendarEvents(calendarId, events, unavailable = false) {
  calendarEventsCache.delete(calendarId);
  calendarEventsCache.set(calendarId, {
    events,
    unavailable,
    cachedAt: Date.now(),
  });
  if (calendarEventsCache.size > MAX_CACHED_CALENDARS) {
    calendarEventsCache.delete(calendarEventsCache.keys().next().value);
  }
}

export function getCachedCalendarAgenda(selectedCalendarIds) {
  const cachedList = getCachedCalendarList();
  if (!cachedList) return null;

  const selectedIds =
    selectedCalendarIds == null ? null : new Set(selectedCalendarIds);
  const selectedCalendars = selectedIds
    ? cachedList.calendars.filter((calendar) => selectedIds.has(calendar.id))
    : cachedList.calendars.filter((calendar) => calendar.selected);
  const cachedCalendars = selectedCalendars
    .map((calendar) => ({
      calendar,
      cached: getCachedCalendarEvents(calendar.id),
    }))
    .filter(({ cached }) => cached);

  if (selectedCalendars.length > 0 && cachedCalendars.length === 0) return null;

  const events = [];
  const unavailableCalendars = [];
  for (const { calendar, cached } of cachedCalendars) {
    if (cached.unavailable) unavailableCalendars.push(calendar.summary);
    events.push(
      ...cached.events.map((event) => {
        const eventData = { ...event, calendarName: calendar.summary };
        if (calendar.color) eventData.color = calendar.color;
        else delete eventData.color;
        return eventData;
      }),
    );
  }
  events.sort((left, right) => Date.parse(left.start) - Date.parse(right.start));

  return {
    agenda: {
      calendars: cachedList.calendars,
      events: events.slice(0, MAX_AGENDA_EVENTS),
      unavailableCalendars,
    },
    isStale:
      cachedList.isStale ||
      cachedCalendars.length < selectedCalendars.length ||
      cachedCalendars.some(({ cached }) => cached.isStale),
  };
}

export function clearCalendarAgendaCache() {
  calendarListCache = undefined;
  calendarEventsCache.clear();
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

function isValidHexColor(value) {
  return typeof value === "string" && /^#[\da-f]{6}$/i.test(value);
}

export function normalizeCalendarList(items) {
  if (!Array.isArray(items)) {
    throw new CalendarApiError("Google Calendar returned an invalid response.");
  }

  const seenIds = new Set();
  const calendars = [];
  for (const calendar of items) {
    const calendarId =
      calendar && typeof calendar.id === "string" ? calendar.id.trim() : "";
    if (
      !calendar ||
      typeof calendar !== "object" ||
      Array.isArray(calendar) ||
      !calendarId ||
      seenIds.has(calendarId)
    ) {
      continue;
    }

    seenIds.add(calendarId);
    const normalizedCalendar = {
      id: calendarId,
      summary:
        typeof calendar.summary === "string" && calendar.summary.trim()
          ? calendar.summary.trim().slice(0, 160)
          : calendarId,
      selected: calendar.selected === true,
    };
    const color = calendar.backgroundColor ?? calendar.color;
    if (isValidHexColor(color)) {
      normalizedCalendar.color = color;
    }
    calendars.push(normalizedCalendar);
  }
  return calendars;
}

export function normalizeCalendarEvents(items, calendar) {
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
          calendarId: calendar.id,
          calendarName: calendar.summary,
          summary:
            typeof event.summary === "string" && event.summary.trim()
              ? event.summary.trim().slice(0, 160)
              : "Untitled event",
          start: start.dateTime,
          allDay: false,
          ...(calendar.color ? { color: calendar.color } : {}),
        };
      }

      if (
        typeof start.date === "string" &&
        isValidAllDayDate(start.date)
      ) {
        return {
          id: event.id,
          calendarId: calendar.id,
          calendarName: calendar.summary,
          summary:
            typeof event.summary === "string" && event.summary.trim()
              ? event.summary.trim().slice(0, 160)
              : "Untitled event",
          start: start.date,
          allDay: true,
          ...(calendar.color ? { color: calendar.color } : {}),
        };
      }

      return null;
    })
    .filter(Boolean)
    .slice(0, MAX_AGENDA_EVENTS);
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

async function requestJson(url, token, signal, errorMessage) {
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    signal,
  });

  if (!response.ok) {
    throw new CalendarApiError(errorMessage, response.status);
  }

  const data = await response.json();
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new CalendarApiError("Google Calendar returned an invalid response.");
  }
  return data;
}

async function requestCalendars(token, signal) {
  const calendars = [];
  const seenPageTokens = new Set();
  let pageToken;

  do {
    const params = new URLSearchParams({
      maxResults: "250",
      showHidden: "true",
    });
    if (pageToken) params.set("pageToken", pageToken);

    const data = await requestJson(
      `${CALENDAR_API_URL}/users/me/calendarList?${params}`,
      token,
      signal,
      "Could not load your Google calendars.",
    );
    calendars.push(
      ...normalizeCalendarList(data.items === undefined ? [] : data.items),
    );

    pageToken = data.nextPageToken;
    if (pageToken !== undefined) {
      if (
        typeof pageToken !== "string" ||
        !pageToken ||
        seenPageTokens.has(pageToken)
      ) {
        throw new CalendarApiError(
          "Google Calendar returned an invalid response.",
        );
      }
      seenPageTokens.add(pageToken);
    }
  } while (pageToken);

  return normalizeCalendarList(calendars);
}

async function requestEvents(token, calendar, signal) {
  const params = new URLSearchParams({
    maxResults: String(MAX_AGENDA_EVENTS),
    orderBy: "startTime",
    singleEvents: "true",
    timeMin: new Date().toISOString(),
  });
  const data = await requestJson(
    `${CALENDAR_API_URL}/calendars/${encodeURIComponent(calendar.id)}/events?${params}`,
    token,
    signal,
    "Could not load Google Calendar events.",
  );
  return normalizeCalendarEvents(
    data.items === undefined ? [] : data.items,
    calendar,
  );
}

async function loadCalendarEvents(token, calendar, signal, forceRefresh) {
  const cached = getCachedCalendarEvents(calendar.id);
  if (!forceRefresh && cached && !cached.isStale) return cached;

  try {
    const events = await requestEvents(token, calendar, signal);
    cacheCalendarEvents(calendar.id, events);
    return { events, unavailable: false };
  } catch (error) {
    if (
      error instanceof CalendarApiError &&
      [403, 404].includes(error.status)
    ) {
      cacheCalendarEvents(calendar.id, [], true);
      return { events: [], unavailable: true };
    }
    throw error;
  }
}

export async function loadCalendarAgenda({
  selectedCalendarIds,
  interactive = false,
  forceRefresh = false,
  signal,
} = {}) {
  let token;
  try {
    token = await getAuthToken(interactive);
  } catch (error) {
    if (error instanceof CalendarAuthError) clearCalendarAgendaCache();
    throw error;
  }

  try {
    const cachedList = getCachedCalendarList();
    let calendars = cachedList?.calendars;
    if (forceRefresh || !cachedList || cachedList.isStale) {
      calendars = await requestCalendars(token, signal);
      cacheCalendarList(calendars);
    }

    const selectedIds =
      selectedCalendarIds == null ? null : new Set(selectedCalendarIds);
    const selectedCalendars = selectedIds
      ? calendars.filter((calendar) => selectedIds.has(calendar.id))
      : calendars.filter((calendar) => calendar.selected);

    for (
      let index = 0;
      index < selectedCalendars.length;
      index += MAX_CONCURRENT_CALENDARS
    ) {
      const batchCalendars = selectedCalendars.slice(
        index,
        index + MAX_CONCURRENT_CALENDARS,
      );
      const results = await Promise.allSettled(
        batchCalendars.map((calendar) =>
          loadCalendarEvents(token, calendar, signal, forceRefresh),
        ),
      );

      const failure = results.find((result) => result.status === "rejected");
      if (failure) throw failure.reason;
    }

    const cachedAgenda = getCachedCalendarAgenda(selectedCalendarIds);
    if (cachedAgenda) return cachedAgenda.agenda;
    throw new CalendarApiError(
      "Google Calendar returned an invalid response.",
    );
  } catch (error) {
    if (error instanceof CalendarApiError && error.status === 401) {
      await removeCachedToken(token);
      clearCalendarAgendaCache();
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
      else {
        clearCalendarAgendaCache();
        resolve();
      }
    });
  });
}
