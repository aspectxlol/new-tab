import assert from "node:assert/strict";
import test from "node:test";
import {
  clearCalendarAgendaCache,
  disconnectCalendar,
  getCachedCalendarAgenda,
  getCalendarSetupIssue,
  loadCalendarAgenda,
  normalizeCalendarEvents,
  normalizeCalendarList,
} from "../src/calendar.js";

function setCalendarGlobals(t, chromeApi, fetchImpl) {
  clearCalendarAgendaCache();
  const previousChrome = Object.getOwnPropertyDescriptor(globalThis, "chrome");
  const previousFetch = globalThis.fetch;

  Object.defineProperty(globalThis, "chrome", {
    configurable: true,
    value: chromeApi,
  });
  globalThis.fetch = fetchImpl;

  t.after(() => {
    clearCalendarAgendaCache();
    globalThis.fetch = previousFetch;
    if (previousChrome) {
      Object.defineProperty(globalThis, "chrome", previousChrome);
    } else {
      delete globalThis.chrome;
    }
  });
}

function createChromeApi(identity = {}) {
  return {
    identity: {
      getAuthToken(_options, callback) {
        callback("test-access-token");
      },
      ...identity,
    },
    runtime: {
      getManifest: () => ({
        oauth2: { client_id: "client.apps.googleusercontent.com" },
      }),
    },
  };
}

function jsonResponse(data) {
  return { ok: true, json: async () => data };
}

function event(id, summary, start) {
  return { id, summary, start: { dateTime: start } };
}

test("normalizes timed and all-day events and defaults untitled events", () => {
  const calendar = { id: "primary", summary: "Personal" };
  const events = normalizeCalendarEvents(
    [
      {
        id: "timed",
        summary: "  Planning  ",
        start: { dateTime: "2026-12-23T10:30:00+07:00" },
      },
      { id: "all-day", start: { date: "2026-12-24" } },
    ],
    calendar,
  );

  assert.deepEqual(events, [
    {
      id: "timed",
      calendarId: "primary",
      calendarName: "Personal",
      summary: "Planning",
      start: "2026-12-23T10:30:00+07:00",
      allDay: false,
    },
    {
      id: "all-day",
      calendarId: "primary",
      calendarName: "Personal",
      summary: "Untitled event",
      start: "2026-12-24",
      allDay: true,
    },
  ]);
});

test("ignores malformed events and caps each calendar at five entries", () => {
  const events = normalizeCalendarEvents(
    [
      { id: "bad-date", start: { date: "not-a-date" } },
      { id: "impossible-date", start: { date: "2026-99-99" } },
      ...Array.from({ length: 6 }, (_, index) => ({
        id: `event-${index}`,
        summary: `Event ${index}`,
        start: { dateTime: `2026-12-2${index + 3}T10:00:00Z` },
      })),
    ],
    { id: "primary", summary: "Personal" },
  );

  assert.equal(events.length, 5);
  assert.equal(events[0].id, "event-0");
  assert.equal(events.at(-1).id, "event-4");
});

test("rejects malformed calendar data and removes invalid or duplicate entries", () => {
  assert.throws(() => normalizeCalendarList({ items: [] }), /invalid response/i);
  assert.deepEqual(
    normalizeCalendarList([
      { id: "primary", summary: "Personal" },
      { id: "primary", summary: "Duplicate" },
      { id: " primary ", summary: "Duplicate" },
      null,
      { id: "", summary: "Invalid" },
    ]),
    [{ id: "primary", summary: "Personal", selected: false }],
  );
});

test("distinguishes missing OAuth setup from a non-extension page", () => {
  const previousChrome = Object.getOwnPropertyDescriptor(globalThis, "chrome");

  Object.defineProperty(globalThis, "chrome", {
    configurable: true,
    value: { runtime: { getManifest: () => ({}) } },
  });

  try {
    assert.equal(getCalendarSetupIssue(), "configuration");
  } finally {
    if (previousChrome) {
      Object.defineProperty(globalThis, "chrome", previousChrome);
    } else {
      delete globalThis.chrome;
    }
  }
});

test("loads and merges upcoming events from every available calendar", async (t) => {
  const requests = [];
  const personal = { id: "primary", summary: "Personal", selected: true };
  const work = {
    id: "work@example.com",
    summary: "Work",
    selected: true,
  };
  const baseTime = Date.now() + 60 * 60 * 1000;
  const calendars = [personal, work];

  setCalendarGlobals(
    t,
    createChromeApi(),
    async (url, options) => {
      const requestUrl = new URL(url);
      requests.push({ url: requestUrl, options });
      if (requestUrl.pathname.endsWith("/users/me/calendarList")) {
        if (requestUrl.searchParams.has("pageToken")) {
          return jsonResponse({ items: [work] });
        }
        return jsonResponse({
          items: [personal],
          nextPageToken: "next-page",
        });
      }

      const calendarId = decodeURIComponent(
        requestUrl.pathname.split("/").at(-2),
      );
      const calendar = calendars.find((item) => item.id === calendarId);
      const offset = calendarId === "primary" ? 0 : 1;
      return jsonResponse({
        items: Array.from({ length: 3 }, (_, index) =>
          event(
            `${calendarId}-${index}`,
            `${calendar.summary} event ${index}`,
            new Date(baseTime + (index * 2 + offset) * 60_000).toISOString(),
          ),
        ),
      });
    },
  );

  const agenda = await loadCalendarAgenda();
  const listRequests = requests.filter((request) =>
    request.url.pathname.endsWith("/users/me/calendarList"),
  );
  const eventRequests = requests.filter((request) =>
    request.url.pathname.endsWith("/events"),
  );

  assert.equal(agenda.calendars.length, 2);
  assert.equal(listRequests.length, 2);
  assert.equal(listRequests[0].url.searchParams.get("showHidden"), "true");
  assert.equal(listRequests[1].url.searchParams.get("pageToken"), "next-page");
  assert.equal(eventRequests.length, 2);
  assert.ok(
    requests.every(
      (request) =>
        request.options.headers.Authorization === "Bearer test-access-token",
    ),
  );
  assert.equal(agenda.events.length, 5);
  assert.equal(agenda.events[0].calendarId, "primary");
  assert.equal(agenda.events[1].calendarId, "work@example.com");
  assert.equal(agenda.events[0].calendarName, "Personal");
});

test("caches each calendar's events for five minutes, supports refresh, and clears on disconnect", async (t) => {
  let requestCount = 0;
  const originalNow = Date.now;
  let now = originalNow();
  Date.now = () => now;
  t.after(() => {
    Date.now = originalNow;
  });

  setCalendarGlobals(
    t,
    createChromeApi({
      clearAllCachedAuthTokens(callback) {
        callback();
      },
    }),
    async (url) => {
      requestCount += 1;
      const requestUrl = new URL(url);
      if (requestUrl.pathname.endsWith("/users/me/calendarList")) {
        return jsonResponse({
          items: [
            {
              id: "primary",
              summary: "Personal",
              selected: true,
              backgroundColor: "#7986cb",
            },
            {
              id: "work",
              summary: "Work",
              backgroundColor: "#0b8043",
            },
          ],
        });
      }

      const calendarId = decodeURIComponent(
        requestUrl.pathname.split("/").at(-2),
      );
      return jsonResponse({
        items: [
          event(
            `${calendarId}-planning`,
            "Planning",
            new Date(Date.now() + 60 * 60 * 1000).toISOString(),
          ),
        ],
      });
    },
  );

  const primaryCalendarIds = ["primary"];
  const firstAgenda = await loadCalendarAgenda({
    selectedCalendarIds: primaryCalendarIds,
  });
  const cachedAgenda = await loadCalendarAgenda({
    selectedCalendarIds: primaryCalendarIds,
  });

  assert.deepEqual(cachedAgenda, firstAgenda);
  assert.equal(requestCount, 2);
  assert.equal(
    getCachedCalendarAgenda(primaryCalendarIds).isStale,
    false,
  );
  assert.equal(firstAgenda.events[0].color, "#7986cb");

  const workAgenda = await loadCalendarAgenda({
    selectedCalendarIds: ["work"],
  });
  assert.equal(workAgenda.events[0].calendarId, "work");
  assert.equal(workAgenda.events[0].color, "#0b8043");
  assert.equal(requestCount, 3);

  await loadCalendarAgenda({ selectedCalendarIds: primaryCalendarIds });
  assert.equal(requestCount, 3);

  await loadCalendarAgenda({
    selectedCalendarIds: primaryCalendarIds,
    forceRefresh: true,
  });
  assert.equal(requestCount, 5);

  now += 5 * 60 * 1000;
  assert.equal(getCachedCalendarAgenda(primaryCalendarIds).isStale, true);
  await loadCalendarAgenda({ selectedCalendarIds: primaryCalendarIds });
  assert.equal(requestCount, 7);
  assert.equal(getCachedCalendarAgenda(primaryCalendarIds).isStale, false);

  await disconnectCalendar();
  assert.equal(getCachedCalendarAgenda(primaryCalendarIds), null);
});

test("only requests events from selected calendars", async (t) => {
  const eventRequests = [];
  const calendars = [
    { id: "primary", summary: "Personal" },
    { id: "work", summary: "Work" },
  ];
  setCalendarGlobals(t, createChromeApi(), async (url) => {
    const requestUrl = new URL(url);
    if (requestUrl.pathname.endsWith("/users/me/calendarList")) {
      return jsonResponse({ items: calendars });
    }
    eventRequests.push(requestUrl.pathname);
    return jsonResponse({ items: [] });
  });

  await loadCalendarAgenda({ selectedCalendarIds: ["work"] });

  assert.equal(eventRequests.length, 1);
  assert.match(eventRequests[0], /\/calendars\/work\/events$/);

  await loadCalendarAgenda({ selectedCalendarIds: [] });
  assert.equal(eventRequests.length, 1);
});

test("uses Google Calendar visibility defaults before a local selection is saved", async (t) => {
  const eventRequests = [];
  const calendars = [
    { id: "primary", summary: "Personal", selected: true },
    { id: "hidden", summary: "Hidden", selected: false },
  ];
  setCalendarGlobals(t, createChromeApi(), async (url) => {
    const requestUrl = new URL(url);
    if (requestUrl.pathname.endsWith("/users/me/calendarList")) {
      return jsonResponse({ items: calendars });
    }
    eventRequests.push(requestUrl.pathname);
    return jsonResponse({ items: [] });
  });

  const agenda = await loadCalendarAgenda();

  assert.equal(agenda.calendars.length, 2);
  assert.equal(eventRequests.length, 1);
  assert.match(eventRequests[0], /\/calendars\/primary\/events$/);
});

test("keeps readable calendars available when another calendar denies events", async (t) => {
  const calendars = [
    { id: "primary", summary: "Personal", selected: true },
    { id: "restricted", summary: "Shared", selected: true },
  ];
  setCalendarGlobals(t, createChromeApi(), async (url) => {
    const requestUrl = new URL(url);
    if (requestUrl.pathname.endsWith("/users/me/calendarList")) {
      return jsonResponse({ items: calendars });
    }
    if (requestUrl.pathname.includes("/calendars/restricted/")) {
      return { ok: false, status: 403 };
    }
    return jsonResponse({
      items: [event("event", "Planning", new Date(Date.now() + 3600000).toISOString())],
    });
  });

  const agenda = await loadCalendarAgenda();

  assert.equal(agenda.calendars.length, 2);
  assert.equal(agenda.events.length, 1);
  assert.deepEqual(agenda.unavailableCalendars, ["Shared"]);
});

test("removes an expired cached token after an unauthorized API response", async (t) => {
  let removedToken;
  const chromeApi = createChromeApi({
    removeCachedAuthToken({ token }, callback) {
      removedToken = token;
      callback();
    },
  });
  setCalendarGlobals(t, chromeApi, async () => ({ ok: false, status: 401 }));

  await assert.rejects(
    loadCalendarAgenda(),
    (error) => error.status === 401,
  );
  assert.equal(removedToken, "test-access-token");
});
