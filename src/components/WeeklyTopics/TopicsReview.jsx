import { useState } from "react";
import { postJson } from "./topicsApi";
import { plural } from "./topicsText";

function TopicCell({ line, week, onSave }) {
    const topic = line.topics[week - 1];
    const [text, setText] = useState(null);
    const [busy, setBusy] = useState(false);
    const label = `${line.program} ${line.year} ${line.days.join(", ")}, week ${week}`;

    if (text === null) {
        return (
            <button type="button" className="wt-topic" aria-label={`${label}: ${topic || "no topic yet"}`}
                onClick={() => setText(topic)}>
                {topic || <span className="wt-empty">Add topic</span>}
            </button>
        );
    }
    const save = async () => {
        setBusy(true);
        if (await onSave(line, week, text)) setText(null);
        setBusy(false);
    };
    return (
        <div className="wt-edit">
            <textarea aria-label={label} rows={4} value={text} autoFocus disabled={busy}
                onChange={(e) => setText(e.target.value)} />
            <button type="button" className="card-btn" disabled={busy} onClick={save}>Save</button>
            <button type="button" className="wt-link" disabled={busy} onClick={() => setText(null)}>Cancel</button>
        </div>
    );
}

// All topics of one term, to read, correct and confirm.
export default function TopicsReview({ center, term, onChanged }) {
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const waiting = term.to_confirm.length;
    const weeks = Array.from({ length: term.weeks }, (_, n) => n + 1);

    const change = async (path, body) => {
        setError("");
        setBusy(true);
        try {
            await postJson(path, { center_code: center, ...body });
            await onChanged();
            return true;
        } catch (e) {
            setError(e.message);
            return false;
        } finally {
            setBusy(false);
        }
    };
    const saveTopic = (line, week, topic) => change("/weekly-topics/edit", {
        term_id: term.id, program: line.program, year: line.year, days: line.days, week, topic,
    });

    if (!term.lines.length) {
        return <p className="wt-note">This term has no classes yet. Add them under Class Configuration first.</p>;
    }
    return (
        <>
            {waiting > 0 ? (
                <div className="wt-confirm" role="group" aria-label="Confirm topics">
                    <p>
                        <strong>{plural(waiting, "topic")} to confirm.</strong> They are marked in yellow. Click a
                        topic to change it. Quizzes already use these topics.
                    </p>
                    <button type="button" className="card-btn" disabled={busy}
                        onClick={() => change("/weekly-topics/confirm", { topic_ids: term.to_confirm })}>
                        Confirm all
                    </button>
                </div>
            ) : term.topics > 0 && <p className="wt-done">All topics of this term are confirmed.</p>}
            {error && <p role="alert" className="wt-error">{error}</p>}
            <div className="wt-scroll" tabIndex={0} role="region" aria-label="Topics by class and week">
                <table>
                    <thead>
                        <tr>
                            <th scope="col">Class</th>
                            {weeks.map((week) => <th scope="col" key={week}>Week {week}</th>)}
                        </tr>
                    </thead>
                    <tbody>
                        {term.lines.map((line) => (
                            <tr key={[line.program, line.year, ...line.days].join("|")}>
                                <th scope="row">
                                    {line.program} {line.year}
                                    <span>{line.days.join(", ")}</span>
                                </th>
                                {weeks.map((week) => (
                                    <td key={week} className={line.to_confirm.includes(week) ? "wt-waiting" : ""}>
                                        <TopicCell line={line} week={week} onSave={saveTopic} />
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </>
    );
}
