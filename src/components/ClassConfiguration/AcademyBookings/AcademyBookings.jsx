import { useCallback, useEffect, useState } from "react";
import "./AcademyBookings.css";
import { loadBookletFolders } from "./bookletFolders";
import {
    NO_PROGRAM, clearedMessage, groupClasses, missingChoice, missingFolders, plural, savedMessage,
} from "./reviewClasses";

const server = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

function Picker({ label, options, chosen, onChange }) {
    return (
        <fieldset className="ab-picker">
            <legend>{label}</legend>
            {options.map((option) => (
                <label key={option} className={chosen.includes(option) ? "ab-chip ab-chip-on" : "ab-chip"}>
                    <input
                        type="checkbox"
                        checked={chosen.includes(option)}
                        onChange={() => onChange(
                            chosen.includes(option)
                                ? chosen.filter((value) => value !== option)
                                : options.filter((value) => value === option || chosen.includes(value))
                        )}
                    />
                    {option}
                </label>
            ))}
        </fieldset>
    );
}

function programName(program) {
    return program === NO_PROGRAM ? "No program" : program;
}

function ClassRow({ item, review, folderNote, onChange }) {
    const missing = missingChoice(item);
    const [open, setOpen] = useState(Boolean(missing));
    const change = (changes) => onChange(item.name, changes);
    const summary = item.weekly
        ? [programName(item.program), item.years.join(", "), item.days.join(", ")].filter(Boolean).join(" · ")
        : item.skip_reason || "Left out";

    return (
        <li className="ab-class" aria-label={item.name}>
            <div className="ab-class-head">
                <div>
                    <strong>{item.name}</strong>
                    <p>
                        {summary || "Not clear from the name"}
                        {missing && <span className="ab-missing">{missing}</span>}
                    </p>
                    <p className="ab-small">
                        {plural(item.students, "student")}
                        {item.grades.length > 0 && ` (${item.grades.join(", ")})`}
                    </p>
                    {folderNote && <p className="ab-folder">{folderNote}</p>}
                </div>
                <button type="button" className="ab-link" onClick={() => setOpen(!open)}>
                    {open ? "Close" : "Change"}
                </button>
            </div>
            {open && (
                <div className="ab-edit">
                    <label className="ab-weekly">
                        <input
                            type="checkbox"
                            checked={item.weekly}
                            onChange={(e) => change({ weekly: e.target.checked })}
                        />
                        This is a weekly class in Gem AI
                    </label>
                    {item.weekly && (
                        <>
                            <label className="ab-program">
                                Program
                                <select value={item.program} onChange={(e) => change({ program: e.target.value })}>
                                    <option value="">Choose a program</option>
                                    {review.programs.map((name) => <option key={name}>{name}</option>)}
                                    <option value={NO_PROGRAM}>No program (no quizzes or booklets)</option>
                                </select>
                            </label>
                            <Picker label="Years" options={review.years} chosen={item.years}
                                onChange={(years) => change({ years })} />
                            <Picker label="Days" options={review.days} chosen={item.days}
                                onChange={(days) => change({ days })} />
                        </>
                    )}
                </div>
            )}
        </li>
    );
}

function CurrentLists({ classes, busy, onClear }) {
    const [confirming, setConfirming] = useState(false);
    if (!classes?.length) return null;
    const count = classes.reduce((total, item) => total + item.students.length, 0);

    return (
        <details className="ab-current">
            <summary>
                Saved now: {plural(classes.length, "class", "classes")}, {plural(count, "enrolment")}
            </summary>
            <ul>
                {classes.map((item) => (
                    <li key={item.id} className="ab-class">
                        <strong>{item.name}</strong>
                        <p className="ab-small">{item.students.map((student) => student.name).join(", ")}</p>
                    </li>
                ))}
            </ul>
            {confirming ? (
                <div role="group" aria-label="Clear class lists" className="ab-error">
                    <p>
                        This deletes these class lists and your saved answers. Student logins, topics and
                        quizzes stay. You can upload the export again afterwards.
                    </p>
                    <button type="button" className="ab-danger" disabled={busy}
                        onClick={() => { setConfirming(false); onClear(); }}>
                        Yes, clear them
                    </button>
                    <button type="button" className="ab-link" onClick={() => setConfirming(false)}>Keep them</button>
                </div>
            ) : (
                <button type="button" className="ab-danger" disabled={busy} onClick={() => setConfirming(true)}>
                    Clear and start again
                </button>
            )}
        </details>
    );
}

export default function AcademyBookings({ loggedInUser, selectedTerm, onBack }) {
    const [file, setFile] = useState(null);
    const [review, setReview] = useState(null);
    const [result, setResult] = useState(null);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const [cleared, setCleared] = useState(null);
    const [current, setCurrent] = useState([]);
    const [folders, setFolders] = useState(null);
    const [foldersFailed, setFoldersFailed] = useState(false);
    const center = loggedInUser.center_code;

    const loadCurrent = useCallback(async () => {
        try {
            const res = await fetch(`${server}/academy-bookings/classes?center_code=${encodeURIComponent(center)}`);
            if (res.ok) setCurrent((await res.json()).classes);
        } catch {
            // Only a summary: uploading still works without it.
        }
    }, [center]);

    useEffect(() => {
        loadCurrent();
        loadBookletFolders().then(setFolders, () => setFoldersFailed(true));
    }, [loadCurrent]);

    const clear = async () => {
        setBusy(true);
        setError("");
        setReview(null);
        setResult(null);
        setFile(null);
        try {
            const res = await fetch(`${server}/academy-bookings/clear`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ center_code: center }),
            });
            if (!res.ok) throw new Error(res.status);
            setCleared(await res.json());
            await loadCurrent();
        } catch {
            setError("The class lists could not be cleared. Please try again.");
        } finally {
            setBusy(false);
        }
    };

    const send = async (step, chosenFile, classes) => {
        const form = new FormData();
        form.append("center_code", center);
        form.append("term_id", String(selectedTerm.id));
        if (classes) form.append("classes", JSON.stringify(classes));
        form.append("file", chosenFile);
        setBusy(true);
        setError("");
        try {
            const res = await fetch(`${server}/academy-bookings/${step}`, { method: "POST", body: form });
            const data = await res.json();
            if (res.ok) return data;
            setError(typeof data.detail === "string" ? data.detail : "This file could not be read.");
        } catch {
            setError("Gem AI could not be reached. Please try again.");
        } finally {
            setBusy(false);
        }
        return null;
    };

    const choose = async (chosenFile) => {
        setFile(chosenFile);
        setReview(null);
        setResult(null);
        setCleared(null);
        setError("");
        if (!chosenFile) return;
        const data = await send("preview", chosenFile);
        if (data) {
            setReview({
                ...data,
                classes: data.classes.map((item) => ({ ...item, unclear: Boolean(missingChoice(item)) })),
            });
        }
    };

    const change = (name, changes) => setReview({
        ...review,
        classes: review.classes.map((item) => (item.name === name ? { ...item, ...changes } : item)),
    });

    const save = async () => {
        const data = await send("save", file, review.classes.map(
            ({ name, weekly, program, years, days }) => ({ name, weekly, program, years, days })
        ));
        if (data) {
            setResult(data);
            setReview(null);
            loadCurrent();
        }
    };

    const groups = review && groupClasses(review.classes);
    const unanswered = review ? review.classes.filter(missingChoice).length : 0;
    const section = (title, note, classes) => classes.length > 0 && (
        <section>
            <h3>{title} ({classes.length})</h3>
            <p className="ab-small">{note}</p>
            <ul>
                {classes.map((item) => (
                    <ClassRow key={item.name} item={item} review={review} onChange={change}
                        folderNote={missingFolders(item, folders, selectedTerm.term_name)} />
                ))}
            </ul>
        </section>
    );

    return (
        <div className="academy-bookings">
            <button type="button" className="class-configuration-back-btn" onClick={onBack}>← Back</button>
            <h2>Update from Academy Bookings</h2>
            <p>
                Choose the enrolments export for {loggedInUser.center_name || "your centre"}. Gem AI works out
                the classes and students for {selectedTerm.term_name}, and remembers your answers for next time.
                Phone numbers, birth dates and medical notes are not saved.
            </p>
            <label className="ab-file">
                Enrolments export (Excel or CSV)
                <input type="file" accept=".xlsx,.csv" disabled={busy}
                    onClick={(e) => { e.target.value = ""; }}
                    onChange={(e) => choose(e.target.files[0] || null)} />
            </label>
            <CurrentLists classes={current} busy={busy} onClear={clear} />

            {busy && <p role="status">Working on it…</p>}
            {error && <p role="alert" className="ab-error">{error}</p>}
            {result && (
                <div role="status" className="ab-done">
                    <strong>The class lists are saved.</strong>
                    {savedMessage(result).map((line) => <p key={line}>{line}</p>)}
                </div>
            )}
            {cleared && (
                <div role="status" className="ab-done">
                    {clearedMessage(cleared).map((line) => <p key={line}>{line}</p>)}
                </div>
            )}
            {result?.logins_that_differ.length > 0 && (
                <details className="ab-note">
                    <summary>
                        {plural(result.logins_that_differ.length, "student login")} with another program, year or day
                    </summary>
                    <p>Chatbot booklets and quizzes follow the login, so please correct these in Exam Management.</p>
                    <ul>
                        {result.logins_that_differ.map((item) => (
                            <li key={item.name + item.login}>
                                <strong>{item.name}</strong>: login says {item.login}, class is {item.class}
                            </li>
                        ))}
                    </ul>
                </details>
            )}

            {review && (
                <>
                    {foldersFailed && (
                        <p className="ab-note">The chatbot&apos;s booklet folders could not be checked just now.</p>
                    )}
                    {review.leaving > 0 && (
                        <p className={review.leaving * 2 > review.enrolled_now ? "ab-error" : "ab-note"}>
                            {review.leaving} of the {plural(review.enrolled_now, "current enrolment")} are
                            not in this file and will be marked as left.
                            {review.leaving * 2 > review.enrolled_now &&
                                " That is more than half, so please check that this is the right centre's file."}
                        </p>
                    )}
                    {section("Needs your answer", "The class name does not say everything.", groups.toAnswer)}
                    {section("Weekly classes", "Check that these are right.", groups.weekly)}
                    {groups.skipped.length > 0 && (
                        <details>
                            <summary>Left out ({groups.skipped.length})</summary>
                            {section("Not weekly classes", "Their students are not saved.", groups.skipped)}
                        </details>
                    )}
                    <div className="ab-save">
                        <button type="button" className="card-btn" disabled={busy || unanswered > 0} onClick={save}>
                            Save class lists
                        </button>
                        {unanswered > 0 && <span>{plural(unanswered, "class", "classes")} still to answer</span>}
                    </div>
                </>
            )}
        </div>
    );
}
