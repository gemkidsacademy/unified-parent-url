// Regression tests for the student win form helpers. Run with:  npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  emptyStudentWin,
  validateStudentWin,
  studentWinFields,
  MAX_PHOTO_BYTES,
} from "./studentWin.js";

const valid = {
  ...emptyStudentWin({ full_name: "Priya Admin", email: "priya@example.com" }, 5692),
  program: "Selective preparation",
  studentFirstName: "Aanya",
  schoolYear: "6",
  achievement: "Offered a place at Penrith Selective High School",
  consent: true,
};

test("prefills name, email and centre from the login", () => {
  const values = emptyStudentWin({ full_name: "Priya", email: "p@x.com" }, 5692);
  assert.equal(values.submitterName, "Priya");
  assert.equal(values.submitterEmail, "p@x.com");
  assert.equal(values.centreId, "5692");
  assert.equal(values.consent, false);
});

test("a complete form has no errors", () => {
  assert.deepEqual(validateStudentWin(valid), []);
});

test("consent is required", () => {
  assert.match(validateStudentWin({ ...valid, consent: false }).join(" "), /parent agrees/);
});

test("surnames are refused", () => {
  assert.match(
    validateStudentWin({ ...valid, studentFirstName: "Aanya Patel" }).join(" "),
    /first name only/
  );
});

test("required fields are checked", () => {
  const errors = validateStudentWin(emptyStudentWin()).join(" ");
  for (const word of ["your name", "valid email", "centre", "program", "first name", "achieved", "parent agrees"]) {
    assert.ok(errors.toLowerCase().includes(word), word);
  }
});

test("photos must be small images", () => {
  assert.deepEqual(validateStudentWin(valid, { type: "image/png", size: 1000 }), []);
  assert.match(validateStudentWin(valid, { type: "application/pdf", size: 10 }).join(), /JPG, PNG or WebP/);
  assert.match(validateStudentWin(valid, { type: "image/jpeg", size: MAX_PHOTO_BYTES + 1 }).join(), /8 MB/);
});

test("sends the field names the backend expects", () => {
  assert.deepEqual(studentWinFields({ ...valid, achievement: "  Won  " }), {
    submitter_name: "Priya Admin",
    submitter_email: "priya@example.com",
    centre_id: "5692",
    program: "Selective preparation",
    student_first_name: "Aanya",
    school_year: "6",
    when: "",
    achievement: "Won",
    consent: "true",
  });
});
