import { useCallback, useEffect, useState } from "react";
import "./WeeklyTopics.css";
import CopyTopics from "./CopyTopics";
import TopicsReview from "./TopicsReview";
import { getJson, send } from "./topicsApi";
import { changeLines, plural, termLabel } from "./topicsText";

function DownloadFile({ center, terms }) {
    const [chosen, setChosen] = useState(terms.map((term) => term.id));
    const [error, setError] = useState("");

    const download = async () => {
        setError("");
        const query = new URLSearchParams([["center_code", center], ...chosen.map((id) => ["term_id", id])]);
        try {
            const url = URL.createObjectURL(await (await send(`/weekly-topics/file?${query}`)).blob());
            const link = document.createElement("a");
            link.href = url;
            link.download = `Weekly topics ${center}.xlsx`;
            link.click();
            URL.revokeObjectURL(url);
        } catch (e) {
            setError(e.message);
        }
    };

    return (
        <section className="wt-panel" aria-label="Get the Excel file">
            <h3>1. Get the Excel file</h3>
            <p>It already has your classes and the topics so far. One term or several can be in one file.</p>
            {terms.map((term) => (
                <label className="wt-check" key={term.id}>
                    <input type="checkbox" checked={chosen.includes(term.id)} onChange={() => setChosen(
                        chosen.includes(term.id) ? chosen.filter((id) => id !== term.id) : [...chosen, term.id]
                    )} />
                    {termLabel(term)}
                </label>
            ))}
            {error && <p role="alert" className="wt-error">{error}</p>}
            <button type="button" className="card-btn" disabled={!chosen.length} onClick={download}>Download</button>
        </section>
    );
}

function UploadFile({ center, onSaved }) {
    const [file, setFile] = useState(null);
    const [check, setCheck] = useState(null);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    const upload = async (chosen, save) => {
        const form = new FormData();
        form.append("center_code", center);
        form.append("save", String(save));
        form.append("file", chosen);
        setBusy(true);
        setError("");
        try {
            const data = await (await send("/weekly-topics/upload", { method: "POST", body: form })).json();
            setCheck(data);
            if (save) await onSaved();
        } catch (e) {
            setCheck(null);
            setError(e.message);
        } finally {
            setBusy(false);
        }
    };
    const count = check ? check.terms.reduce((total, item) => total + item.added + item.changed.length, 0) : 0;

    return (
        <section className="wt-panel" aria-label="Upload it">
            <h3>2. Upload it</h3>
            <p>You see what changes before anything is saved. An empty cell never removes a topic.</p>
            <label className="wt-field">
                Weekly topics file (Excel)
                <input type="file" accept=".xlsx" disabled={busy}
                    onClick={(e) => { e.target.value = ""; }}
                    onChange={(e) => {
                        const chosen = e.target.files[0] || null;
                        setFile(chosen);
                        setCheck(null);
                        setError("");
                        if (chosen) upload(chosen, false);
                    }} />
            </label>
            {busy && !check && <p role="status">Working on it…</p>}
            {error && <p role="alert" className="wt-error">{error}</p>}
            {check && (
                <div className={check.saved ? "wt-done" : "wt-note"} role="status">
                    <strong>{check.saved ? "Saved." : count ? "This is what will change:" : "This file changes nothing."}</strong>
                    {(check.saved || count > 0) && check.terms.map((item, n) => (
                        <div key={n}>
                            <p>{item.term}: {changeLines(item).join(" ")}</p>
                            {!check.saved && item.changed.length > 0 && (
                                <details>
                                    <summary>See the changed topics</summary>
                                    <ul>
                                        {item.changed.map((change) => (
                                            <li key={change.class + change.week}>
                                                {change.class}, week {change.week}: <s>{change.old}</s> {change.new}
                                            </li>
                                        ))}
                                    </ul>
                                </details>
                            )}
                        </div>
                    ))}
                </div>
            )}
            {check && !check.saved && count > 0 && (
                <button type="button" className="card-btn" disabled={busy} onClick={() => upload(file, true)}>
                    Save {plural(count, "topic")}
                </button>
            )}
        </section>
    );
}

export default function WeeklyTopics({ loggedInUser, onBack }) {
    const center = loggedInUser.center_code;
    const [terms, setTerms] = useState(null);
    const [termId, setTermId] = useState(null);
    const [error, setError] = useState("");

    const load = useCallback(() => getJson(`/weekly-topics?center_code=${encodeURIComponent(center)}`).then(
        (data) => {
            setTerms(data.terms);
            setError("");
        },
        (e) => setError(e.message),
    ), [center]);

    useEffect(() => {
        load();
    }, [load]);

    const current = terms?.filter((term) => !term.ended) || [];
    const shown = terms?.find((term) => term.id === termId)
        || terms?.find((term) => term.is_active) || current[0] || terms?.[terms.length - 1];

    return (
        <div className="weekly-topics">
            {onBack && <button type="button" className="class-configuration-back-btn" onClick={onBack}>← Back</button>}
            <h2>Weekly Topics</h2>
            <p>
                What each class learns each week{loggedInUser.center_name ? ` at ${loggedInUser.center_name}` : ""}.
                Quizzes are made from these topics.
            </p>
            {error && <p role="alert" className="wt-error">{error}</p>}
            {!terms && !error && <p role="status">Loading…</p>}
            {terms?.length === 0 && <p className="wt-note">This centre has no terms yet. Add one under Academic Term first.</p>}
            {current.length > 0 && (
                <div className="wt-panels">
                    <DownloadFile center={center} terms={current} />
                    <UploadFile center={center} onSaved={load} />
                    <CopyTopics center={center} terms={current} onCopied={load} />
                </div>
            )}
            {shown && (
                <section aria-label="Review">
                    <h3>Review and confirm</h3>
                    <label className="wt-field">
                        Term
                        <select value={shown.id} onChange={(e) => setTermId(Number(e.target.value))}>
                            {terms.map((term) => (
                                <option key={term.id} value={term.id}>
                                    {termLabel(term)}{term.to_confirm.length > 0 && ` (${term.to_confirm.length} to confirm)`}
                                </option>
                            ))}
                        </select>
                    </label>
                    <TopicsReview key={shown.id} center={center} term={shown} onChanged={load} />
                </section>
            )}
        </div>
    );
}
