import { useEffect, useState } from "react";
import "./Training.css";
import TeacherTable from "./TeacherTable";
import { getJson, putJson } from "./trainingApi";
import { notices } from "./trainingText";

function SetUpTeacher({ centre, teacher, onSaved, onClose }) {
    const [courses, setCourses] = useState(teacher.courses ?? teacher.suggested);
    const [relief, setRelief] = useState(teacher.relief_only);
    const [type, setType] = useState(teacher.check.type || centre.checks[0]);
    const [number, setNumber] = useState(teacher.check.number || "");
    const [expiry, setExpiry] = useState(teacher.check.expiry || "");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    const save = async (event) => {
        event.preventDefault();
        setBusy(true);
        setError("");
        try {
            onSaved(await putJson(`/training/teachers/${teacher.id}`, {
                courses, relief_only: relief, check_type: type, check_number: number, check_expiry: expiry || null,
            }));
        } catch (e) {
            setError(e.message);
            setBusy(false);
        }
    };
    return (
        <form className="tr-card" onSubmit={save} aria-label={`Set up ${teacher.name}`}>
            <h3>{teacher.name}</h3>
            <fieldset>
                <legend>Courses they teach</legend>
                {teacher.courses === null && teacher.suggested.length > 0 && (
                    <p>Ticked from the classes they have in Gem AI. Please check them, then save.</p>
                )}
                {centre.courses.map((course) => (
                    <label className="tr-check" key={course.id}>
                        <input type="checkbox" checked={courses.includes(course.id)} onChange={(e) => setCourses(
                            e.target.checked ? [...courses, course.id] : courses.filter((id) => id !== course.id)
                        )} />
                        {course.title}
                    </label>
                ))}
                <p>Leave all of them empty for a teacher of another program, such as abacus or robotics.</p>
            </fieldset>
            <label className="tr-check">
                <input type="checkbox" checked={relief} onChange={(e) => setRelief(e.target.checked)} />
                Relief teacher only (skips the modules on exams, reports and interviews)
            </label>
            <fieldset>
                <legend>Safety check</legend>
                <p>Fill this in once you have verified that the check is cleared. Until then, leave the number and date empty.</p>
                <div className="tr-row">
                    <label className="tr-field">
                        Type
                        <select value={type} onChange={(e) => setType(e.target.value)}>
                            {centre.checks.map((name) => <option key={name}>{name}</option>)}
                        </select>
                    </label>
                    <label className="tr-field">
                        Number
                        <input value={number} maxLength={60} onChange={(e) => setNumber(e.target.value)} />
                    </label>
                    <label className="tr-field">
                        Expiry date
                        <input type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} />
                    </label>
                </div>
            </fieldset>
            {error && <p role="alert" className="tr-error">{error}</p>}
            <button type="submit" className="card-btn" disabled={busy}>Save</button>
            <button type="button" className="tr-link" onClick={onClose}>Cancel</button>
        </form>
    );
}

// Training and safety checks of one centre's teachers.
export default function CentreTraining({ centerCode }) {
    const [centre, setCentre] = useState(null);
    const [chosen, setChosen] = useState(null);
    const [error, setError] = useState("");

    useEffect(() => {
        getJson(`/training/centre?center_code=${encodeURIComponent(centerCode)}`).then(setCentre, (e) => setError(e.message));
    }, [centerCode]);

    const teacher = centre?.teachers.find((item) => item.id === chosen);
    const news = centre ? notices(centre.teachers) : [];
    return (
        <div className="training">
            <h2>Teacher training{centre && ` at ${centre.center_name}`}</h2>
            <p>See who can teach, choose each teacher&apos;s courses and record their safety check.</p>
            {error && <p role="alert" className="tr-error">{error}</p>}
            {!centre && !error && <p role="status">Loading…</p>}
            {centre && !centre.open && (
                <p className="tr-note">
                    Teachers can&apos;t see their training until head office opens it. You can already set up courses and checks.
                </p>
            )}
            {centre && !centre.has_safety && (
                <p className="tr-note">There is no safety page for this centre&apos;s state yet, so nobody shows as ready to teach.</p>
            )}
            {news.length > 0 && (
                <div className="tr-note" role="group" aria-label="Needs attention">
                    <strong>Needs attention</strong>
                    <ul>{news.map((line) => <li key={line}>{line}</li>)}</ul>
                </div>
            )}
            {centre && <TeacherTable teachers={centre.teachers} onChoose={setChosen} />}
            {teacher && (
                <SetUpTeacher key={teacher.id} centre={centre} teacher={teacher} onClose={() => setChosen(null)}
                    onSaved={(data) => { setCentre(data); setChosen(null); }} />
            )}
        </div>
    );
}
