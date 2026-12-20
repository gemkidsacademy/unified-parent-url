// Pure helpers for the "Share a student win" form (no React), so they can be
// tested with `npm test`.

export const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

export const THANK_YOU_MESSAGE =
  "Thank you! Gem Kids will check this win and add it to the website soon.";

export function emptyStudentWin(admin = {}, defaultCentreId = "") {
  return {
    submitterName: admin.full_name || "",
    submitterEmail: admin.email || "",
    centreId: defaultCentreId ? String(defaultCentreId) : "",
    program: "",
    studentFirstName: "",
    schoolYear: "",
    when: "",
    achievement: "",
    consent: false,
  };
}

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// Returns a list of messages; empty when the form can be sent.
export function validateStudentWin(values, photo) {
  const errors = [];
  const text = (v) => String(v || "").trim();

  if (!text(values.submitterName)) errors.push("Please enter your name.");
  if (!EMAIL_RE.test(text(values.submitterEmail))) errors.push("Please enter a valid email.");
  if (!text(values.centreId)) errors.push("Please choose a centre.");
  if (!text(values.program)) errors.push("Please choose a program.");
  if (!text(values.studentFirstName)) errors.push("Please enter the student's first name.");
  if (/\s/.test(text(values.studentFirstName))) {
    errors.push("Use the student's first name only, no surname.");
  }
  if (!text(values.achievement)) errors.push("Please say what they achieved.");
  if (text(values.achievement).length > 200) {
    errors.push("Keep the achievement to 200 characters or fewer.");
  }
  if (!values.consent) {
    errors.push("Please confirm the parent agrees to the win being shared.");
  }
  if (photo) {
    if (!PHOTO_TYPES.includes(photo.type)) {
      errors.push("The photo must be a JPG, PNG or WebP image.");
    } else if (photo.size > MAX_PHOTO_BYTES) {
      errors.push("The photo must be 8 MB or smaller.");
    }
  }
  return errors;
}

// The fields the backend's POST /student-wins expects.
export function studentWinFields(values) {
  return {
    submitter_name: values.submitterName.trim(),
    submitter_email: values.submitterEmail.trim(),
    centre_id: String(values.centreId),
    program: values.program,
    student_first_name: values.studentFirstName.trim(),
    school_year: values.schoolYear.trim(),
    when: values.when.trim(),
    achievement: values.achievement.trim(),
    consent: values.consent ? "true" : "false",
  };
}

export function buildStudentWinFormData(values, photo) {
  const formData = new FormData();
  Object.entries(studentWinFields(values)).forEach(([key, value]) =>
    formData.append(key, value)
  );
  if (photo) formData.append("photo", photo);
  return formData;
}
