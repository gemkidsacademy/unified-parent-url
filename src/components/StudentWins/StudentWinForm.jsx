import { useEffect, useState } from "react";
import { API_BASE_URL } from "../../config/api";
import {
  emptyStudentWin,
  validateStudentWin,
  buildStudentWinFormData,
  THANK_YOU_MESSAGE,
} from "./studentWin";
import "./StudentWinForm.css";

// "Share a student win": franchisees and centre staff send a student's
// success to head office. The backend saves it as a pending Achievement on
// the Gem Kids website and emails head office to approve it.
function StudentWinForm({ admin }) {
  const [options, setOptions] = useState({ programs: [], centres: [] });
  const [values, setValues] = useState(() => emptyStudentWin(admin));
  const [photo, setPhoto] = useState(null);
  const [photoInputKey, setPhotoInputKey] = useState(0);
  const [loadError, setLoadError] = useState("");
  const [errors, setErrors] = useState([]);
  const [isSending, setIsSending] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/student-wins/options`);
        const data = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(data?.detail || "Unable to load the form.");
        }
        if (cancelled) return;
        setOptions({ programs: data.programs || [], centres: data.centres || [] });
        if (data.default_centre_id) {
          setValues((current) =>
            current.centreId ? current : { ...current, centreId: String(data.default_centre_id) }
          );
        }
      } catch (error) {
        if (!cancelled) setLoadError(error.message);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const update = (field) => (event) => {
    const value = event.target.type === "checkbox" ? event.target.checked : event.target.value;
    setValues((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSending) return;

    const problems = validateStudentWin(values, photo);
    setErrors(problems);
    if (problems.length) return;

    setIsSending(true);
    try {
      const response = await fetch(`${API_BASE_URL}/student-wins`, {
        method: "POST",
        body: buildStudentWinFormData(values, photo),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.detail || "Sorry, the win couldn't be sent. Please try again.");
      }
      setSent(true);
    } catch (error) {
      setErrors([error.message]);
    } finally {
      setIsSending(false);
    }
  };

  const startAnother = () => {
    setValues((current) => ({
      ...emptyStudentWin(admin, current.centreId),
      submitterName: current.submitterName,
      submitterEmail: current.submitterEmail,
    }));
    setPhoto(null);
    setPhotoInputKey((key) => key + 1);
    setErrors([]);
    setSent(false);
  };

  if (sent) {
    return (
      <section className="student-win-card student-win-done" aria-live="polite">
        <h2>🎉 Win sent</h2>
        <p>{THANK_YOU_MESSAGE}</p>
        <button type="button" className="admin-save-button" onClick={startAnother}>
          Share another win
        </button>
      </section>
    );
  }

  return (
    <section className="student-win-card">
      <header className="student-win-header">
        <h2>Share a student win</h2>
        <p>
          Tell head office about a student's success, such as a selective school offer, an
          OC place or a competition result. Head office checks each win before it appears on
          the Gem Kids website.
        </p>
        <ul className="student-win-rules">
          <li>Only share with the parent's consent.</li>
          <li>First name only, no surnames.</li>
          <li>Don't invent or exaggerate results.</li>
        </ul>
      </header>

      {loadError && (
        <p className="student-win-error" role="alert">
          {loadError}
        </p>
      )}

      <form className="student-win-form" onSubmit={handleSubmit} noValidate>
        <label>
          Your name *
          <input type="text" value={values.submitterName} onChange={update("submitterName")} maxLength={100} />
        </label>

        <label>
          Your email *
          <input type="email" value={values.submitterEmail} onChange={update("submitterEmail")} maxLength={200} />
        </label>

        <label>
          Centre *
          <select value={values.centreId} onChange={update("centreId")}>
            <option value="">Choose a centre</option>
            {options.centres.map((centre) => (
              <option key={centre.id} value={String(centre.id)}>
                {centre.name}
              </option>
            ))}
          </select>
        </label>

        <label>
          Program *
          <select value={values.program} onChange={update("program")}>
            <option value="">Choose a program</option>
            {options.programs.map((program) => (
              <option key={program} value={program}>
                {program}
              </option>
            ))}
          </select>
        </label>

        <label>
          Student's first name *
          <input
            type="text"
            value={values.studentFirstName}
            onChange={update("studentFirstName")}
            maxLength={60}
            placeholder="e.g. Aanya"
          />
        </label>

        <label>
          School year
          <input type="text" value={values.schoolYear} onChange={update("schoolYear")} maxLength={30} placeholder="e.g. 6" />
        </label>

        <label>
          When
          <input type="text" value={values.when} onChange={update("when")} maxLength={30} placeholder="e.g. 2026" />
        </label>

        <label className="student-win-wide">
          What did they achieve *
          <input
            type="text"
            value={values.achievement}
            onChange={update("achievement")}
            maxLength={200}
            placeholder="e.g. Offered a place at Penrith Selective High School"
          />
        </label>

        <label className="student-win-wide">
          Photo (optional, JPG, PNG or WebP, up to 8 MB)
          <input
            key={photoInputKey}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => setPhoto(event.target.files?.[0] || null)}
          />
        </label>

        <label className="student-win-wide student-win-consent">
          <input type="checkbox" checked={values.consent} onChange={update("consent")} />
          The student's parent agrees to this win being shared on the Gem Kids website. *
        </label>

        {errors.length > 0 && (
          <ul className="student-win-error student-win-wide" role="alert">
            {errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        )}

        <div className="student-win-wide">
          <button type="submit" className="admin-save-button" disabled={isSending || Boolean(loadError)}>
            {isSending ? "Sending..." : "Send to head office"}
          </button>
        </div>
      </form>
    </section>
  );
}

export default StudentWinForm;
