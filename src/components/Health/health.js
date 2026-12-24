// Helpers for the health dashboard. Kept apart from the page so that they can
// be tested without a browser.

export const STATUS = {
  critical: { label: "Act now", icon: "✕", rank: 0 },
  warning: { label: "Plan ahead", icon: "!", rank: 1 },
  ok: { label: "Working", icon: "✓", rank: 2 },
  off: { label: "Not set up", icon: "–", rank: 3 },
};

export const GROUPS = [
  { id: "ai", title: "AI models", note: "What writes the answers, marks and quizzes." },
  { id: "services", title: "Connected services", note: "What Gem AI needs to store files, send emails and publish." },
  { id: "websites", title: "Websites", note: "Every address is opened, and its security certificate checked." },
  { id: "software", title: "Software versions", note: "Old versions keep working, but stop getting security fixes." },
];

export const HISTORY_DAYS = 14;

export function headline(checks) {
  const count = (status) => checks.filter((check) => check.status === status).length;
  const urgent = count("critical");
  const soon = count("warning");
  if (urgent) {
    return {
      status: "critical",
      title: urgent === 1 ? "1 thing needs action now" : `${urgent} things need action now`,
      note: soon ? `${soon} more to plan ahead for.` : "Everything else is working.",
    };
  }
  if (soon) {
    return {
      status: "warning",
      title: "Everything is working",
      note: soon === 1 ? "1 thing to plan ahead for." : `${soon} things to plan ahead for.`,
    };
  }
  return { status: "ok", title: "Everything is working", note: "Nothing needs your attention." };
}

export function byUrgency(checks) {
  return [...checks].sort((a, b) => STATUS[a.status].rank - STATUS[b.status].rank);
}

// A plain day such as 2027-01-14, the same in every time zone.
export function formatDay(day) {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-AU", {
    day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  });
}

export function formatMoment(moment, timeZone) {
  return new Date(moment).toLocaleString("en-AU", {
    weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone,
  });
}

function dayKey(moment, timeZone) {
  return new Date(moment).toLocaleDateString("en-CA", { timeZone });
}

// The worst status of one check on each of the last 14 days, oldest first, in
// the viewer's own time zone. status is null on days without a check.
export function dailyHistory(history, id, now = new Date(), timeZone = undefined) {
  const worst = {};
  for (const run of history) {
    const status = run.statuses[id];
    if (!status) continue;
    const day = dayKey(run.ran_at, timeZone);
    if (!worst[day] || STATUS[status].rank < STATUS[worst[day]].rank) worst[day] = status;
  }
  // Counting back from today's date, not in 24-hour steps, so that a
  // daylight saving change can't skip or repeat a day.
  const today = Date.parse(`${dayKey(now, timeZone)}T00:00:00Z`);
  return Array.from({ length: HISTORY_DAYS }, (_, index) => {
    const day = new Date(today - (HISTORY_DAYS - 1 - index) * 86400000).toISOString().slice(0, 10);
    return { day, status: worst[day] || null };
  });
}
