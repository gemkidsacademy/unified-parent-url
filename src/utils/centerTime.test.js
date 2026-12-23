import test from "node:test";
import assert from "node:assert/strict";
import { centerNow, weekdayOf } from "./centerTime.js";
import { getActiveNotifications } from "./getActiveNotifications.js";

// 10:30 on Saturday 19 Dec in Sydney, 17:30 on Friday 18 Dec in Dallas.
const MOMENT = new Date("2026-12-18T23:30:00Z");

test("each centre has its own date and time", () => {
  assert.deepEqual(centerNow("Australia/Sydney", MOMENT), { date: "2026-12-19", time: "10:30" });
  assert.deepEqual(centerNow("Australia/Melbourne", MOMENT), { date: "2026-12-19", time: "10:30" });
  assert.deepEqual(centerNow("America/Chicago", MOMENT), { date: "2026-12-18", time: "17:30" });
});

test("a missing or unknown timezone falls back to Sydney", () => {
  assert.equal(centerNow(undefined, MOMENT).date, "2026-12-19");
  assert.equal(centerNow("Not/AZone", MOMENT).date, "2026-12-19");
});

test("the weekday of a date doesn't depend on the device", () => {
  assert.equal(weekdayOf("2026-12-19"), "Saturday");
});

test("notifications start and end with the centre's day", () => {
  const notification = { active: true, startDate: "2026-12-19", endDate: "2026-12-19" };
  const shown = (zone, moment) =>
    getActiveNotifications([notification], zone, moment).length === 1;

  assert.ok(shown("Australia/Sydney", MOMENT));
  assert.ok(!shown("America/Chicago", MOMENT));
  const nextDay = new Date("2026-12-19T23:30:00Z");
  assert.ok(!shown("Australia/Sydney", nextDay));
  assert.ok(shown("America/Chicago", nextDay));
  assert.ok(!getActiveNotifications([{ ...notification, active: false }], "Australia/Sydney", MOMENT).length);
});
