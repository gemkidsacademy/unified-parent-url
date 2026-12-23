// Time at a centre. The centre's timezone comes from the backend as
// center_time_zone, so "today" and "now" don't depend on the timezone of the
// server or of the device that shows the page.
export const DEFAULT_TIME_ZONE = "Australia/Sydney";

const isValidTimeZone = (timeZone) => {
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone });
    return true;
  } catch {
    return false;
  }
};

// Returns { date: "YYYY-MM-DD", time: "HH:MM" } for the current time in timeZone.
export const centerNow = (timeZone, now = new Date()) => {
  const zone =
    timeZone && isValidTimeZone(timeZone) ? timeZone : DEFAULT_TIME_ZONE;
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map(({ type, value }) => [type, value])
  );

  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
  };
};

// "2026-12-19" -> "Saturday", in every timezone.
export const weekdayOf = (date) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-AU", {
    weekday: "long",
    timeZone: "UTC",
  });
