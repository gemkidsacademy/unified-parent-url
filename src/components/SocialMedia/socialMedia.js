// Helpers for the Social media tab. Kept free of React so they can be
// tested with `npm test`. Limits match the backend (social_media.py).

export const BRANDS = ["Gem Kids Academy", "RoboThink"];

export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
export const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm"];
export const MAX_PHOTO_BYTES = 25 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 500 * 1024 * 1024;
export const MAX_NOTE_LENGTH = 1000;
export const ACCEPT = [...PHOTO_TYPES, ...VIDEO_TYPES].join(",");

const EXTENSION_TYPES = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
  heif: "image/heif",
  mp4: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
};

// Some phones send HEIC or MOV files with an empty type; fall back to the
// file name.
export function contentTypeOf(file) {
  const type = (file?.type || "").toLowerCase();
  if (type) return type;
  const ext = (file?.name || "").split(".").pop().toLowerCase();
  return EXTENSION_TYPES[ext] || "";
}

export function formatBytes(bytes) {
  if (!bytes) return "0 MB";
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(mb >= 10 ? 0 : 1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

// Returns a problem for this file, or "" if it can be uploaded.
export function fileProblem(file) {
  const type = contentTypeOf(file);
  if (PHOTO_TYPES.includes(type)) {
    return file.size > MAX_PHOTO_BYTES ? `${file.name}: photos can be up to 25 MB.` : "";
  }
  if (VIDEO_TYPES.includes(type)) {
    return file.size > MAX_VIDEO_BYTES ? `${file.name}: videos can be up to 500 MB.` : "";
  }
  return `${file.name}: use JPG, PNG, WEBP or HEIC photos, or MP4, MOV or WEBM videos.`;
}

export function validateUploadForm({ brand, files, note, showsChildren, consent }) {
  const problems = [];
  if (!BRANDS.includes(brand)) problems.push("Choose Gem Kids Academy or RoboThink.");
  if (!files || files.length === 0) problems.push("Choose at least one photo or video.");
  for (const file of files || []) {
    const problem = fileProblem(file);
    if (problem) problems.push(problem);
  }
  if ((note || "").length > MAX_NOTE_LENGTH) problems.push("Keep the note under 1,000 characters.");
  if (showsChildren && !consent) {
    problems.push("Tick the consent box, or untick 'shows children'. Children without consent can't be posted.");
  }
  return problems;
}

export function startUploadBody(file, { brand, note, showsChildren, consent, centerCode }) {
  const body = {
    brand,
    content_type: contentTypeOf(file),
    size_bytes: file.size,
    filename: file.name,
    note: note || "",
    shows_children: Boolean(showsChildren),
    consent_confirmed: Boolean(showsChildren && consent),
  };
  if (centerCode) body.center_code = centerCode;
  return body;
}

export const UPLOAD_STATUS = {
  received: "Ready",
  held: "Held: no consent",
  used: "Posted",
};

export const POST_STATUS = {
  draft: "Waiting for centre check",
  changes_requested: "Changes asked",
  centre_confirmed: "Centre checked, waiting for head office",
  approved: "Approved, will publish at its time",
  scheduled: "Scheduled",
  publishing: "Publishing now",
  published: "Published",
  publish_failed: "Didn't publish, see the error",
  skipped: "Skipped",
};

// What each kind of login may do with a post in a given status.
export function postActions(status, isHeadOffice, needsHeadOffice = false) {
  // Centre admins approve their own centre's posts; head office can too.
  // Posts with prices, offers or results wait for head office.
  const open = !["scheduled", "publishing", "published", "skipped"].includes(status);
  const actions = [];
  if (open && status !== "approved" && (isHeadOffice || !needsHeadOffice)) actions.push("approve");
  if (open) actions.push("request_changes");
  if (isHeadOffice && status === "approved") actions.push("mark_scheduled");
  if (open) actions.push("skip");
  return actions;
}

// Approve stays greyed out until Claude has reworked a post that someone
// asked to change (Gem, 21 Dec 2026).
export function waitingForRework(status) {
  return status === "changes_requested";
}

export function formatLocal(value) {
  // "2027-01-21T18:30" -> "Thu 21 Jan, 6:30 pm" without time zone shifts.
  const match = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(value || "");
  if (!match) return value || "";
  const [, y, m, d, hh, mm] = match.map(Number);
  const day = new Date(Date.UTC(y, m - 1, d));
  const weekday = day.toLocaleDateString("en-AU", { weekday: "short", timeZone: "UTC" });
  const month = day.toLocaleDateString("en-AU", { month: "short", timeZone: "UTC" });
  const hour = hh % 12 === 0 ? 12 : hh % 12;
  return `${weekday} ${d} ${month}, ${hour}:${String(mm).padStart(2, "0")} ${hh < 12 ? "am" : "pm"}`;
}

// After a centre or head office picks a post's day: what to tell them.
export function pickedDayNote(result) {
  if (!result) return "";
  const when = formatLocal(result.scheduled_local);
  const others = result.same_day || [];
  if (!others.length) return `It now goes out ${when}.`;
  const times = others.map((o) => formatLocal(o.scheduled_local)).join(", ");
  return `It now goes out ${when}. Another post for this Page also goes out that day (${times}); move it if you want the day to yourselves.`;
}

// After Skip: what happened to the post's uploads.
export function skipNote(result) {
  const removed = result?.uploads_removed || [];
  const kept = result?.uploads_kept || [];
  const parts = ["Post skipped."];
  if (removed.length) parts.push(removed.length === 1 ? "Its upload was deleted." : `${removed.length} uploads were deleted.`);
  kept.forEach((k) => parts.push(`Upload ${k.id} was kept: ${k.reason}`));
  if (!result?.uploads_removed) parts.push("Its uploads stay available for future posts.");
  return parts.join(" ");
}

// What the confirm tick-box says, from the checks waiting for it.
export function confirmLabel(checks) {
  const rules = (checks || []).filter((c) => c.level === "confirm").map((c) => c.rule);
  const parts = [];
  if (rules.includes("child_names")) parts.push("the caption names no child");
  if (rules.includes("repeat_upload")) parts.push("the images show different parts of the upload");
  return parts.length ? `I've checked: ${parts.join(", and ")}` : "I've checked the points above";
}

// Head office: what stops approval. "block" checks must be fixed first;
// "confirm" checks (a caption that may name a child) need a tick.
export function approvalState(checks, confirmed) {
  const list = checks || [];
  const blocking = list.filter((c) => c.level === "block");
  const toConfirm = list.filter((c) => c.level === "confirm");
  return {
    blocking,
    toConfirm,
    canApprove: blocking.length === 0 && (toConfirm.length === 0 || Boolean(confirmed)),
  };
}

// The backend sends {detail: "text"}, {detail: {errors}} or {detail: {message}}.
export function errorText(detail) {
  if (typeof detail === "string") return detail;
  if (detail?.message) return detail.message;
  if (detail?.errors) return Object.values(detail.errors).join(" ");
  return "Something went wrong. Please try again.";
}
