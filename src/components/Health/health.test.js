import test from "node:test";
import assert from "node:assert/strict";
import { byUrgency, dailyHistory, formatDay, headline } from "./health.js";

const checks = (...statuses) => statuses.map((status, id) => ({ id, status }));

test("the headline counts what needs attention", () => {
  assert.equal(headline(checks("ok", "off")).title, "Everything is working");
  assert.equal(headline(checks("critical", "ok")).title, "1 thing needs action now");
  assert.deepEqual(headline(checks("critical", "critical", "warning")), {
    status: "critical", title: "2 things need action now", note: "1 more to plan ahead for.",
  });
  assert.equal(headline(checks("warning")).note, "1 thing to plan ahead for.");
});

test("urgent checks come first", () => {
  assert.deepEqual(
    byUrgency(checks("off", "ok", "warning", "critical")).map((c) => c.status),
    ["critical", "warning", "ok", "off"],
  );
});

test("a switch-off day is the same day everywhere", () => {
  assert.match(formatDay("2027-01-14"), /^14 Jan 2027$/);
});

test("history shows the worst status of each day in the viewer's time zone", () => {
  const history = [
    { ran_at: "2026-12-23T12:00:00Z", statuses: { a: "critical" } }, // 23 Dec, 11 pm in Sydney
    { ran_at: "2026-12-23T14:00:00Z", statuses: { a: "ok" } }, // 24 Dec, 1 am in Sydney
    { ran_at: "2026-12-24T01:00:00Z", statuses: { a: "warning", b: "ok" } },
  ];
  const days = dailyHistory(history, "a", new Date("2026-12-24T03:00:00Z"), "Australia/Sydney");
  assert.equal(days.length, 14);
  assert.deepEqual(days.slice(-3), [
    { day: "2026-12-22", status: null },
    { day: "2026-12-23", status: "critical" },
    { day: "2026-12-24", status: "warning" },
  ]);
});

test("a daylight saving change neither skips nor repeats a day", () => {
  const days = dailyHistory([], "a", new Date("2027-04-04T14:30:00Z"), "Australia/Sydney");
  assert.equal(new Set(days.map((d) => d.day)).size, 14);
  assert.equal(days.at(-1).day, "2027-04-05");
});
