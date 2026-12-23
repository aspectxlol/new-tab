import assert from "node:assert/strict";
import test from "node:test";
import {
  clearGoogleTasksCache,
  getCachedGoogleTasks,
  loadGoogleTasks,
} from "../src/tasks.js";

function setGoogleGlobals(t, fetchImpl) {
  clearGoogleTasksCache();
  const previousChrome = Object.getOwnPropertyDescriptor(globalThis, "chrome");
  const previousFetch = globalThis.fetch;
  Object.defineProperty(globalThis, "chrome", {
    configurable: true,
    value: {
      identity: {
        getAuthToken(_options, callback) {
          callback("test-access-token");
        },
      },
      runtime: {},
    },
  });
  globalThis.fetch = fetchImpl;

  t.after(() => {
    clearGoogleTasksCache();
    globalThis.fetch = previousFetch;
    if (previousChrome) {
      Object.defineProperty(globalThis, "chrome", previousChrome);
    } else {
      delete globalThis.chrome;
    }
  });
}

function jsonResponse(data) {
  return { ok: true, json: async () => data };
}

test("loads open tasks across lists, excludes completed tasks, and reuses fresh cache", async (t) => {
  const originalNow = Date.now;
  let now = originalNow();
  Date.now = () => now;
  t.after(() => {
    Date.now = originalNow;
  });
  let requestCount = 0;
  setGoogleGlobals(t, async (url, options) => {
    requestCount += 1;
    assert.equal(options.headers.Authorization, "Bearer test-access-token");
    const requestUrl = new URL(url);
    if (requestUrl.pathname.endsWith("/users/@me/lists")) {
      return jsonResponse({
        items: [
          { id: "personal", title: "Personal" },
          { id: "work", title: "Work" },
        ],
      });
    }

    assert.equal(requestUrl.searchParams.get("showCompleted"), "false");
    assert.equal(requestUrl.searchParams.get("showHidden"), "false");
    if (requestUrl.pathname.endsWith("/lists/personal/tasks")) {
      return jsonResponse({
        items: [
          {
            id: "later",
            title: "Later",
            status: "needsAction",
            due: "2026-12-26T00:00:00.000Z",
          },
          { id: "done", title: "Done", status: "completed" },
          { id: "undated", title: "Undated", status: "needsAction" },
        ],
        nextPageToken: "more",
      });
    }
    return jsonResponse({
      items: [
        {
          id: "sooner",
          title: "Sooner",
          status: "needsAction",
          due: "2026-12-24T00:00:00.000Z",
        },
      ],
    });
  });

  const data = await loadGoogleTasks();
  assert.deepEqual(
    data.tasks.map(({ id, taskListTitle }) => [id, taskListTitle]),
    [
      ["sooner", "Work"],
      ["later", "Personal"],
      ["undated", "Personal"],
    ],
  );
  assert.equal(data.hasMoreTasks, true);
  assert.equal(requestCount, 3);
  assert.equal(getCachedGoogleTasks().isStale, false);

  await loadGoogleTasks();
  assert.equal(requestCount, 3);

  now += 5 * 60 * 1000;
  assert.equal(getCachedGoogleTasks().isStale, true);
  await loadGoogleTasks();
  assert.equal(requestCount, 6);
});
