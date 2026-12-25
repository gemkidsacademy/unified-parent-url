import { useState } from "react";
import "./Training.css";
import GuidePart from "./GuidePart";
import ModuleQuiz from "./ModuleQuiz";
import { getJson, postJson } from "./trainingApi";
import { showDate, toDo } from "./trainingText";

const SECTIONS = [["work", "Working at Gem"], ["gem-ai", "Using Gem AI"]];

function Agreement({ lines, onSigned, onClose }) {
    const [agreed, setAgreed] = useState([]);
    const [name, setName] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    const sign = async (event) => {
        event.preventDefault();
        setBusy(true);
        setError("");
        try {
            onSigned(await postJson("/training/me/agreement", { name, agreed: lines.filter((line) => agreed.includes(line)) }));
        } catch (e) {
            setError(e.message);
            setBusy(false);
        }
    };
    return (
        <form className="tr-read" onSubmit={sign}>
            <button type="button" className="tr-link" onClick={onClose}>← Your training</button>
            <h2>Teacher agreement</h2>
            <p>Tick each line, then type your name.</p>
            {lines.map((line) => (
                <label className="tr-check" key={line}>
                    <input type="checkbox" checked={agreed.includes(line)} onChange={(e) => setAgreed(
                        e.target.checked ? [...agreed, line] : agreed.filter((other) => other !== line)
                    )} />
                    {line}
                </label>
            ))}
            <label className="tr-field">
                Your full name
                <input value={name} maxLength={120} autoComplete="name" onChange={(e) => setName(e.target.value)} />
            </label>
            {error && <p role="alert" className="tr-error">{error}</p>}
            <button type="submit" className="card-btn" disabled={busy || agreed.length < lines.length || !name.trim()}>
                Sign
            </button>
        </form>
    );
}

// The teacher's own training. training is the answer of /training/me.
export default function TeacherTraining({ training, onChange }) {
    const [page, setPage] = useState("home");
    const [module, setModule] = useState(null);
    const [error, setError] = useState("");
    const { modules } = training;
    const done = modules.length - training.left;
    const next = modules.find((item) => !item.done);
    const list = toDo(training, true);

    const go = (name) => {
        setPage(name);
        window.scrollTo(0, 0);
    };
    const open = async (id) => {
        setError("");
        try {
            setModule(await getJson(`/training/me/modules/${id}`));
            go("guide");
        } catch (e) {
            setError(e.message);
            go("home");
        }
    };
    const refresh = () => getJson("/training/me").then(onChange, (e) => setError(e.message));

    if (page === "agreement") {
        return (
            <div className="training">
                <Agreement lines={training.agreement} onClose={() => go("home")}
                    onSigned={(data) => { onChange(data); go("home"); }} />
            </div>
        );
    }
    if (page === "quiz") {
        return (
            <div className="training">
                <ModuleQuiz module={module} onGuide={() => go("guide")} onClose={() => go("home")}
                    onPassed={refresh} onUpdated={() => open(module.id)} />
            </div>
        );
    }
    if (page === "guide") {
        const all = module.pass_mark === module.quiz.length;
        return (
            <div className="training">
                <article className="tr-read">
                    <button type="button" className="tr-link" onClick={() => go("home")}>← Your training</button>
                    <h2>{module.title}</h2>
                    <p>{module.summary}</p>
                    {module.guide.map((part, n) => <GuidePart part={part} key={n} />)}
                    {module.sources.length > 0 && (
                        <p>
                            Official sources:{" "}
                            {module.sources.map(([name, url], n) => (
                                <span key={url}>{n > 0 && ", "}<a href={url} target="_blank" rel="noreferrer">{name}</a></span>
                            ))}
                        </p>
                    )}
                    <button type="button" className="card-btn" onClick={() => go("quiz")}>Start the quiz</button>
                    <p>
                        {module.quiz.length} questions. {all ? "All must be correct." : `You need ${module.pass_mark} correct.`}{" "}
                        Try as often as you like.
                    </p>
                </article>
            </div>
        );
    }
    return (
        <div className="training">
            <h2>Your training</h2>
            <p>
                {training.deadline && !training.ready
                    ? `Please finish by ${showDate(training.deadline)}.`
                    : "Finish these before your first class."}{" "}
                Your progress is saved, so you can stop and come back.
            </p>
            {error && <p role="alert" className="tr-error">{error}</p>}
            <div className="tr-top">
                <section className="tr-card" aria-label="Your progress">
                    <h3>{done} of {modules.length} modules done</h3>
                    <progress value={done} max={modules.length} aria-label="Modules done" />
                    {next && <button type="button" className="card-btn" onClick={() => open(next.id)}>Continue: {next.title}</button>}
                    {!next && !training.signed && training.can_sign && (
                        <button type="button" className="card-btn" onClick={() => go("agreement")}>Sign the agreement</button>
                    )}
                </section>
                <section className="tr-card" aria-label="What is left">
                    <h3>{training.ready ? "You are ready to teach" : "Still to do"}</h3>
                    {training.ready
                        ? <p>Your training, agreement and safety check are all complete.</p>
                        : <ul>{list.map((item) => <li key={item}>{item}</li>)}</ul>}
                </section>
            </div>
            {SECTIONS.map(([section, title]) => (
                <section key={section} aria-label={title}>
                    <h3>{title}</h3>
                    {modules.filter((item) => item.section === section).map((item) => (
                        <button type="button" className="tr-module" key={item.id} onClick={() => open(item.id)}>
                            <span className={item.done ? "tr-dot tr-yes" : "tr-dot"} aria-hidden="true">{item.done ? "✓" : ""}</span>
                            <span className="tr-about"><strong>{item.title}</strong>{item.summary}</span>
                            <span className={item.done ? "tr-tag tr-yes" : "tr-tag"}>
                                {item.done ? `Passed ${item.score}%` : `${item.minutes} min`}
                            </span>
                        </button>
                    ))}
                </section>
            ))}
            <section aria-label="Last step">
                <h3>Last step</h3>
                <button type="button" className="tr-module" disabled={!training.can_sign || Boolean(training.signed)}
                    onClick={() => go("agreement")}>
                    <span className={training.signed ? "tr-dot tr-yes" : "tr-dot"} aria-hidden="true">{training.signed ? "✓" : ""}</span>
                    <span className="tr-about">
                        <strong>Teacher agreement</strong>
                        {training.signed ? `Signed by ${training.signed}` : "Opens when every module is passed"}
                    </span>
                </button>
            </section>
        </div>
    );
}
