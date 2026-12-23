import assert from "node:assert/strict";
import test from "node:test";
import { normalizeSettings } from "../src/settings.js";

test("uses Google Calendar visibility until a local selection is saved", () => {
  assert.equal(normalizeSettings({}).calendarIds, null);
});

test("normalizes and deduplicates selected calendar IDs", () => {
  assert.deepEqual(
    normalizeSettings({
      calendarIds: [" personal ", "work", "personal", "", null],
    }).calendarIds,
    ["personal", "work"],
  );
});
