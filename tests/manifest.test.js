import assert from "node:assert/strict";
import test from "node:test";
import createManifest from "../manifest.config.js";

test("keeps Calendar permissions out until an OAuth client ID is configured", () => {
  const manifest = createManifest("");

  assert.deepEqual(manifest.permissions, ["storage"]);
  assert.equal(manifest.oauth2, undefined);
  assert.deepEqual(manifest.host_permissions, ["https://api.open-meteo.com/*"]);
});

test("requests read-only access to calendars and their events when configured", () => {
  const manifest = createManifest("test-client.apps.googleusercontent.com");

  assert.ok(manifest.permissions.includes("identity"));
  assert.deepEqual(manifest.host_permissions, [
    "https://www.googleapis.com/*",
    "https://tasks.googleapis.com/*",
    "https://api.open-meteo.com/*",
  ]);
  assert.deepEqual(manifest.oauth2, {
    client_id: "test-client.apps.googleusercontent.com",
    scopes: [
      "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
      "https://www.googleapis.com/auth/calendar.events.readonly",
      "https://www.googleapis.com/auth/tasks.readonly",
    ],
  });
});
