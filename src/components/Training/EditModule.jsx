import { useState } from "react";
import { putJson } from "./trainingApi";
import { KINDS, rowsToText, textToRows } from "./trainingText";

const EMPTY_QUESTION = { question: "", right: "", wrong: ["", ""], why: "" };

// Head office changes a module: its guide, its quiz and whether teachers see it.
export default function EditModule({ module, onSaved, onClose }) {
    const [words, setWords] = useState({ title: module.title, summary: module.summary, minutes: module.minutes });
    const [parts, setParts] = useState(module.guide.map((part, n) => ({ ...part, key: n, text: rowsToText(part.rows) })));
    const [quiz, setQuiz] = useState(module.quiz.map((item, n) => ({ ...item, key: n })));
    const [live, setLive] = useState(module.live);
    const [askAgain, setAskAgain] = useState(false);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    const change = (set, index, values) => set((list) => list.map((item, n) => (n === index ? { ...item, ...values } : item)));
    const remove = (set, index) => set((list) => list.filter((_, n) => n !== index));
    const add = (set, item) => set((list) => [...list, { ...item, key: Math.max(-1, ...list.map((other) => other.key)) + 1 }]);

    const save = async (event) => {
        event.preventDefault();
        const empty = parts.find((part) => !textToRows(part.text).length);
        if (empty) {
            setError(`"${empty.heading || "A part without a heading"}" is empty. Write something or remove it.`);
            return;
        }
        setBusy(true);
        setError("");
        try {
            onSaved(await putJson(`/training/modules/${module.id}`, {
                ...words, minutes: Number(words.minutes), revision: module.revision, live, ask_again: askAgain,
                guide: parts.map(({ heading, kind, text }) => ({ heading, kind, rows: textToRows(text) })),
                quiz: quiz.map(({ question, right, wrong, why }) => ({ question, right, wrong, why })),
            }));
        } catch (e) {
            setError(e.message);
            setBusy(false);
        }
    };
    const field = (label, value, onChange, more = {}) => (
        <label className="tr-field">{label}<input required value={value} onChange={(e) => onChange(e.target.value)} {...more} /></label>
    );

    return (
        <form className="tr-read" onSubmit={save}>
            <button type="button" className="tr-link" onClick={onClose}>← All modules</button>
            <h2>Edit: {module.title}</h2>
            {field("Title", words.title, (title) => setWords({ ...words, title }), { maxLength: 120 })}
            {field("Short description", words.summary, (summary) => setWords({ ...words, summary }), { maxLength: 300 })}
            {field("Minutes", words.minutes, (minutes) => setWords({ ...words, minutes }), { type: "number", min: 1, max: 120 })}

            <h3>Guide</h3>
            {parts.map((part, n) => (
                <fieldset className="tr-card" key={part.key}>
                    <legend>Part {n + 1}</legend>
                    {field("Heading", part.heading, (heading) => change(setParts, n, { heading }), { required: false, maxLength: 200 })}
                    <label className="tr-field">
                        Shown as
                        <select value={part.kind} onChange={(e) => change(setParts, n, { kind: e.target.value })}>
                            {Object.entries(KINDS).map(([kind, [name]]) => <option key={kind} value={kind}>{name}</option>)}
                        </select>
                    </label>
                    <label className="tr-field">
                        Words
                        <textarea rows={Math.min(14, part.text.split("\n").length + 2)} value={part.text}
                            onChange={(e) => change(setParts, n, { text: e.target.value })} />
                        <small>{KINDS[part.kind][1]}</small>
                    </label>
                    <button type="button" className="tr-link" onClick={() => remove(setParts, n)}>Remove this part</button>
                </fieldset>
            ))}
            <button type="button" className="tr-link" onClick={() => add(setParts, { heading: "", kind: "text", text: "" })}>Add a part</button>

            <h3>Quiz</h3>
            {quiz.map((item, n) => (
                <fieldset className="tr-card" key={item.key}>
                    <legend>Question {n + 1}</legend>
                    {field("Question", item.question, (question) => change(setQuiz, n, { question }))}
                    {field("Right answer", item.right, (right) => change(setQuiz, n, { right }))}
                    {item.wrong.map((answer, m) => (
                        <div key={m}>
                            {field(`Wrong answer ${m + 1}`, answer, (text) => change(setQuiz, n, {
                                wrong: item.wrong.map((other, k) => (k === m ? text : other)),
                            }))}
                        </div>
                    ))}
                    {field("Why", item.why, (why) => change(setQuiz, n, { why }))}
                    {quiz.length > 1 && (
                        <button type="button" className="tr-link" onClick={() => remove(setQuiz, n)}>Remove this question</button>
                    )}
                </fieldset>
            ))}
            <button type="button" className="tr-link" onClick={() => add(setQuiz, EMPTY_QUESTION)}>Add a question</button>

            <label className="tr-check">
                <input type="checkbox" checked={live} onChange={(e) => setLive(e.target.checked)} />
                Teachers can see this module
            </label>
            <label className="tr-check">
                <input type="checkbox" checked={askAgain} onChange={(e) => setAskAgain(e.target.checked)} />
                Ask teachers who already passed to take it again
            </label>
            {error && <p role="alert" className="tr-error">{error}</p>}
            <button type="submit" className="card-btn" disabled={busy}>Save module</button>
        </form>
    );
}
