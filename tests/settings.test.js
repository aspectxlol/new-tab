import assert from "node:assert/strict";
import test from "node:test";
import { normalizeSettings } from "../src/settings.js";

test("uses Google Calendar visibility until a local selection is saved", () => {
  assert.equal(normalizeSettings({}).calendarIds, null);
});

test("keeps weather opt-in and normalizes its saved settings", () => {
  assert.equal(normalizeSettings({}).weatherEnabled, false);
  assert.equal(normalizeSettings({}).weatherAnimationEnabled, false);
  assert.equal(
    normalizeSettings({ weatherEnabled: true }).weatherEnabled,
    true,
  );
  assert.equal(
    normalizeSettings({ weatherAnimationEnabled: true }).weatherAnimationEnabled,
    true,
  );
  assert.equal(
    normalizeSettings({ weatherAnimationEnabled: "true" })
      .weatherAnimationEnabled,
    false,
  );
});

test("normalizes and deduplicates selected calendar IDs", () => {
  assert.deepEqual(
    normalizeSettings({
      calendarIds: [" personal ", "work", "personal", "", null],
    }).calendarIds,
    ["personal", "work"],
  );
});
