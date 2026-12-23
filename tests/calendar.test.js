import assert from "node:assert/strict";
import test from "node:test";
import {
  getCalendarSetupIssue,
  loadCalendarEvents,
  normalizeCalendarEvents,
} from "../src/calendar.js";

test("normalizes timed and all-day events and defaults untitled events", () => {
  const events = normalizeCalendarEvents([
    {
      id: "timed",
      summary: "  Planning  ",
      start: { dateTime: "2026-12-23T10:30:00+07:00" },
    },
    { id: "all-day", start: { date: "2026-12-24" } },
  ]);

  assert.deepEqual(events, [
    {
      id: "timed",
      summary: "Planning",
      start: "2026-12-23T10:30:00+07:00",
      allDay: false,
    },
    {
      id: "all-day",
      summary: "Untitled event",
      start: "2026-12-24",
      allDay: true,
    },
  ]);
});

test("ignores malformed events and caps the agenda at five entries", () => {
  const events = normalizeCalendarEvents([
    { id: "bad-date", start: { date: "not-a-date" } },
    { id: "impossible-date", start: { date: "2026-99-99" } },
    ...Array.from({ length: 6 }, (_, index) => ({
      id: `event-${index}`,
      summary: `Event ${index}`,
      start: { dateTime: `2026-12-2${index + 3}T10:00:00Z` },
    })),
  ]);

  assert.equal(events.length, 5);
  assert.equal(events[0].id, "event-0");
  assert.equal(events.at(-1).id, "event-4");
});

test("rejects a malformed calendar response", () => {
  assert.throws(
    () => normalizeCalendarEvents({ items: [] }),
    /invalid response/i,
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

test("requests only upcoming primary-calendar events with a bearer token", async () => {
  const previousChrome = Object.getOwnPropertyDescriptor(globalThis, "chrome");
  const previousFetch = globalThis.fetch;
  let request;

  Object.defineProperty(globalThis, "chrome", {
    configurable: true,
    value: {
      identity: {
        getAuthToken(options, callback) {
          assert.equal(options.interactive, true);
          callback("test-access-token");
        },
      },
      runtime: {
        getManifest: () => ({
          oauth2: { client_id: "client.apps.googleusercontent.com" },
        }),
      },
    },
  });
  globalThis.fetch = async (url, options) => {
    request = { url: new URL(url), options };
    return {
      ok: true,
      json: async () => ({
        items: [
          {
            id: "next-event",
            summary: "Planning",
            start: { dateTime: "2026-12-23T10:30:00Z" },
          },
        ],
      }),
    };
  };

  try {
    assert.equal(getCalendarSetupIssue(), null);
    const events = await loadCalendarEvents({ interactive: true });
    assert.equal(request.url.origin, "https://www.googleapis.com");
    assert.equal(
      request.url.pathname,
      "/calendar/v3/calendars/primary/events",
    );
    assert.equal(request.url.searchParams.get("maxResults"), "5");
    assert.equal(request.url.searchParams.get("singleEvents"), "true");
    assert.equal(request.url.searchParams.get("orderBy"), "startTime");
    assert.ok(request.url.searchParams.has("timeMin"));
    assert.equal(
      request.options.headers.Authorization,
      "Bearer test-access-token",
    );
    assert.equal(events[0].id, "next-event");
  } finally {
    globalThis.fetch = previousFetch;
    if (previousChrome) {
      Object.defineProperty(globalThis, "chrome", previousChrome);
    } else {
      delete globalThis.chrome;
    }
  }
});

test("removes an expired cached token after an unauthorized API response", async () => {
  const previousChrome = Object.getOwnPropertyDescriptor(globalThis, "chrome");
  const previousFetch = globalThis.fetch;
  let removedToken;

  Object.defineProperty(globalThis, "chrome", {
    configurable: true,
    value: {
      identity: {
        getAuthToken(_options, callback) {
          callback("expired-token");
        },
        removeCachedAuthToken({ token }, callback) {
          removedToken = token;
          callback();
        },
      },
      runtime: {},
    },
  });
  globalThis.fetch = async () => ({ ok: false, status: 401 });

  try {
    await assert.rejects(
      loadCalendarEvents(),
      (error) => error.status === 401,
    );
    assert.equal(removedToken, "expired-token");
  } finally {
    globalThis.fetch = previousFetch;
    if (previousChrome) {
      Object.defineProperty(globalThis, "chrome", previousChrome);
    } else {
      delete globalThis.chrome;
    }
  }
});
