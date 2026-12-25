import { useState } from "react";
import { postJson } from "./trainingApi";
import { shuffled } from "./trainingText";

// The quiz of one module, one question at a time.
export default function ModuleQuiz({ module, onGuide, onClose, onPassed, onUpdated }) {
    const [questions] = useState(() => module.quiz.map((item) => ({ ...item, options: shuffled(item.options) })));
    const [answers, setAnswers] = useState([]);
    const [marked, setMarked] = useState(null);
    const [result, setResult] = useState(null);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const url = `/training/me/modules/${module.id}`;
    const number = marked ? answers.length - 1 : answers.length;
    const question = questions[number];

    const ask = async (work) => {
        setBusy(true);
        setError("");
        try {
            await work();
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    };
    const pick = (answer) => ask(async () => {
        const reply = await postJson(`${url}/answer`, { revision: module.revision, question: number, answer });
        setAnswers([...answers, answer]);
        setMarked(reply);
    });
    const next = () => {
        if (answers.length < questions.length) {
            setMarked(null);
            return;
        }
        ask(async () => {
            const reply = await postJson(`${url}/finish`, { revision: module.revision, answers });
            setResult(reply);
            if (reply.passed) onPassed();
        });
    };

    if (result) {
        return (
            <div className="tr-read" role="status">
                <h2>{result.passed ? "You passed" : "Not quite yet"}</h2>
                <p>
                    You got {result.correct} of {result.questions} correct.{" "}
                    {result.passed
                        ? "This module is now marked as done."
                        : `You need ${result.pass_mark === result.questions ? "all of them" : result.pass_mark}. Read the guide again, then have another go.`}
                </p>
                <button type="button" className="card-btn" onClick={result.passed ? onClose : onGuide}>
                    {result.passed ? "Back to your training" : "Read the guide"}
                </button>
            </div>
        );
    }
    return (
        <div className="tr-read">
            <button type="button" className="tr-link" onClick={onGuide}>← Back to the guide</button>
            <p>{module.title}, question {number + 1} of {questions.length}</p>
            <h2>{question.question}</h2>
            {question.options.map((option) => {
                const right = marked && option === marked.right;
                const wrong = marked && !right && option === answers[number];
                return (
                    <button type="button" key={option} disabled={busy || Boolean(marked)} onClick={() => pick(option)}
                        className={`tr-option${right ? " tr-yes" : ""}${wrong ? " tr-no" : ""}`}>
                        {option}
                    </button>
                );
            })}
            <div aria-live="polite">
                {marked && (
                    <p>
                        <strong>{marked.correct ? "Correct." : "Not this one. The right answer is in green."}</strong>{" "}
                        {marked.why}
                    </p>
                )}
                {error && <p role="alert" className="tr-error">{error}</p>}
            </div>
            {marked && (
                <button type="button" className="card-btn" disabled={busy} onClick={next} autoFocus>
                    {answers.length < questions.length ? "Next question" : "See your result"}
                </button>
            )}
            {error && <button type="button" className="tr-link" onClick={onUpdated}>Start this quiz again</button>}
        </div>
    );
}
