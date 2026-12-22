// Regression tests for the Social media tab helpers. Run with:  npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  contentTypeOf,
  fileProblem,
  validateUploadForm,
  startUploadBody,
  approvalState,
  errorText,
  postActions,
  formatLocal,
  MAX_VIDEO_BYTES,
  waitingForRework,
  confirmLabel,
  pickedDayNote,
  skipNote,
} from "./socialMedia.js";

const photo = { name: "comp.jpg", type: "image/jpeg", size: 2_000_000 };
const video = { name: "reel.MOV", type: "", size: 80_000_000 };

test("guesses the type of phone files with no type", () => {
  assert.equal(contentTypeOf(video), "video/quicktime");
  assert.equal(contentTypeOf({ name: "a.HEIC", type: "" }), "image/heic");
});

test("rejects unsupported and oversized files", () => {
  assert.equal(fileProblem(photo), "");
  assert.match(fileProblem({ name: "doc.pdf", type: "application/pdf", size: 10 }), /use JPG/);
  assert.match(fileProblem({ ...video, size: MAX_VIDEO_BYTES + 1 }), /500 MB/);
});

test("children need the consent tick", () => {
  const base = { brand: "RoboThink", files: [photo], note: "", showsChildren: true, consent: false };
  assert.equal(validateUploadForm(base).length, 1);
  assert.deepEqual(validateUploadForm({ ...base, consent: true }), []);
  assert.deepEqual(validateUploadForm({ ...base, showsChildren: false }), []);
});

test("needs a brand and a file", () => {
  const problems = validateUploadForm({ brand: "", files: [], note: "" });
  assert.equal(problems.length, 2);
});

test("consent is only sent when children are shown", () => {
  const body = startUploadBody(photo, { brand: "RoboThink", showsChildren: false, consent: true });
  assert.equal(body.consent_confirmed, false);
  assert.equal(body.content_type, "image/jpeg");
  assert.equal(body.center_code, undefined);
  const ho = startUploadBody(photo, { brand: "RoboThink", centerCode: "BE01" });
  assert.equal(ho.center_code, "BE01");
});

test("centres approve their own posts; offers wait for head office", () => {
  assert.deepEqual(postActions("draft", false), ["approve", "request_changes", "skip"]);
  assert.deepEqual(postActions("draft", false, true), ["request_changes", "skip"]);
  assert.ok(postActions("draft", true, true).includes("approve"));
  assert.deepEqual(postActions("approved", true), ["request_changes", "mark_scheduled", "skip"]);
  assert.deepEqual(postActions("approved", false), ["request_changes", "skip"]);
  assert.deepEqual(postActions("scheduled", true), []);
});

test("shows post times as the centre's local time", () => {
  assert.equal(formatLocal("2027-01-21T18:30"), "Thu 21 Jan, 6:30 pm");
  assert.equal(formatLocal("2027-01-22T00:05"), "Fri 22 Jan, 12:05 am");
});

test("approval waits for blocking checks and child-name confirmation", () => {
  const asset = { rule: "finished_asset", level: "block", message: "Attach" };
  const name = { rule: "child_names", level: "confirm", message: "Ava" };
  assert.equal(approvalState([], false).canApprove, true);
  assert.equal(approvalState(undefined, false).canApprove, true);
  assert.equal(approvalState([asset], true).canApprove, false);
  assert.equal(approvalState([name], false).canApprove, false);
  assert.equal(approvalState([name], true).canApprove, true);
  assert.equal(approvalState([asset, name], true).blocking.length, 1);
});

test("reads every backend error shape", () => {
  assert.equal(errorText("Nope"), "Nope");
  assert.equal(errorText({ message: "Over the link limit", checks: [] }), "Over the link limit");
  assert.equal(errorText({ errors: { a: "One.", b: "Two." } }), "One. Two.");
  assert.match(errorText(null), /Something went wrong/);
});

test("published posts are locked; failed ones can be approved again", () => {
  assert.deepEqual(postActions("published", true), []);
  assert.deepEqual(postActions("publishing", true), []);
  assert.ok(postActions("publish_failed", true).includes("approve"));
});

test("approve waits while changes are asked for", () => {
  assert.equal(waitingForRework("changes_requested"), true);
  assert.equal(waitingForRework("draft"), false);
  assert.equal(waitingForRework("approved"), false);
});

test("confirm box says what is being confirmed", () => {
  assert.equal(confirmLabel([{ rule: "child_names", level: "confirm" }]), "I've checked: the caption names no child");
  assert.match(confirmLabel([{ rule: "repeat_upload", level: "confirm" }]), /different parts/);
  assert.match(
    confirmLabel([{ rule: "child_names", level: "confirm" }, { rule: "repeat_upload", level: "confirm" }]),
    /no child, and the images/
  );
});

test("picked day note mentions other posts that day", () => {
  assert.equal(pickedDayNote({ scheduled_local: "2027-01-26T09:00", same_day: [] }), "It now goes out Tue 26 Jan, 9:00 am.");
  assert.match(
    pickedDayNote({ scheduled_local: "2027-01-26T09:00", same_day: [{ id: 2, scheduled_local: "2027-01-26T18:30" }] }),
    /also goes out that day \(Tue 26 Jan, 6:30 pm\)/
  );
});

test("skip note says what happened to the uploads", () => {
  assert.equal(skipNote({ uploads_removed: [4], uploads_kept: [] }), "Post skipped. Its upload was deleted.");
  assert.match(
    skipNote({ uploads_removed: [], uploads_kept: [{ id: 5, reason: "Another post still uses it (Wed 30 Dec 6:30 pm)." }] }),
    /Upload 5 was kept: Another post still uses it/
  );
  assert.match(skipNote({ status: "skipped" }), /stay available/);
});
