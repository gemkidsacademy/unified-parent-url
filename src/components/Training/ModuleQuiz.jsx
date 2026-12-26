import { useEffect, useLayoutEffect, useRef, useState } from "react";
import LessonSteps from "./LessonSteps";
import { postJson } from "./trainingApi";
import { shuffled } from "./trainingText";

// The quiz of one module, one question at a time. next is the module to do after this one.
export default function ModuleQuiz({ module, next, onGuide, onClose, onPassed, onUpdated, onOpen }) {
    const [questions] = useState(() => module.quiz.map((item) => ({ ...item, options: shuffled(item.options) })));
    const [number, setNumber] = useState(0);
    const [answers, setAnswers] = useState([]);
    const [marks, setMarks] = useState([]);
    const [result, setResult] = useState(null);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const top = useRef(null);
    const title = useRef(null);
    const feedback = useRef(null);
    const nextButton = useRef(null);
    const url = `/training/me/modules/${module.id}`;
    const question = questions[number];
    const picked = answers[number];
    const marked = marks[number];
    const last = number + 1 === questions.length;

    // Each question, and the result, starts at the top.
    useLayoutEffect(() => {
        title.current.focus({ preventScroll: true });
        top.current.scrollIntoView();
    }, [number, result]);

    useEffect(() => {
        if (!marked) return;
        nextButton.current.focus({ preventScroll: true });
        const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        feedback.current.scrollIntoView({ block: "nearest", behavior: still ? "auto" : "smooth" });
    }, [marked]);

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
    // The buttons are not disabled while an answer is checked: that would make them all change colour for a moment.
    const pick = (answer) => {
        if (busy || marked) return;
        setAnswers([...answers.slice(0, number), answer]);
        ask(async () => {
            const reply = await postJson(`${url}/answer`, { revision: module.revision, question: number, answer });
            setMarks([...marks, reply]);
        });
    };
    const goOn = () => {
        if (busy) return;
        if (!last) {
            setNumber(number + 1);
            return;
        }
        ask(async () => {
            const reply = await postJson(`${url}/finish`, { revision: module.revision, answers });
            setResult(reply);
            if (reply.passed) onPassed();
        });
    };

    if (result) {
        const share = (result.correct / result.questions) * 100;
        return (
            <div className="tr-lesson" ref={top}>
                <LessonSteps now={result.passed ? 3 : 1} />
                <div className={`tr-result ${result.passed ? "tr-good" : "tr-again"}`}>
                    <div className="tr-score" style={{ "--share": `${share}%` }} aria-hidden="true">
                        <span>{result.correct}<small>/{result.questions}</small></span>
                    </div>
                    <h2 ref={title} tabIndex={-1}>{result.passed ? "You passed" : "Not quite yet"}</h2>
                    <p>
                        You got {result.correct} of {result.questions} correct.{" "}
                        {result.passed
                            ? "This module is now marked as done."
                            : `You need ${result.pass_mark === result.questions ? "all of them" : result.pass_mark}. Read the guide again, then have another go.`}
                    </p>
                    <div className="tr-actions">
                        {!result.passed && <button type="button" className="card-btn" onClick={onGuide}>Read the guide</button>}
                        {result.passed && next && (
                            <button type="button" className="card-btn" onClick={() => onOpen(next.id)}>Next: {next.title}</button>
                        )}
                        {result.passed && (
                            <button type="button" className={next ? "tr-link" : "card-btn"} onClick={onClose}>Back to your training</button>
                        )}
                    </div>
                </div>
            </div>
        );
    }
    return (
        <div className="tr-lesson" ref={top}>
            <button type="button" className="tr-link" onClick={onGuide}>← Back to the guide</button>
            <LessonSteps now={1} />
            <div className="tr-quiz">
                <div className="tr-bars" aria-hidden="true">
                    {questions.map((item, n) => (
                        <i key={n} className={marks[n] ? (marks[n].correct ? "tr-right" : "tr-wrong") : n === number ? "tr-now" : undefined} />
                    ))}
                </div>
                <p className="tr-count">{module.title}, question {number + 1} of {questions.length}</p>
                <h2 ref={title} tabIndex={-1}>{question.question}</h2>
                {question.options.map((option, n) => {
                    let look = "";
                    if (marked) look = option === marked.right ? " tr-right" : option === picked ? " tr-wrong" : " tr-rest";
                    else if (busy && option === picked) look = " tr-picked";
                    return (
                        <button type="button" key={option} aria-disabled={busy || Boolean(marked)} onClick={() => pick(option)}
                            className={`tr-option${look}`}>
                            <span className="tr-letter" aria-hidden="true">
                                {look === " tr-right" ? "✓" : look === " tr-wrong" ? "✕" : "ABCDEFGH"[n]}
                            </span>
                            {option}
                        </button>
                    );
                })}
                <div aria-live="polite">
                    {marked && (
                        <div className={`tr-feedback ${marked.correct ? "tr-good" : "tr-again"}`} ref={feedback}>
                            <div>
                                <strong>{marked.correct ? "Correct." : "Not this one. The right answer is in green."}</strong>
                                <p>{marked.why}</p>
                            </div>
                            <button type="button" className="card-btn" aria-disabled={busy} onClick={goOn} ref={nextButton}>
                                {last ? "See your result" : "Next question"}
                            </button>
                        </div>
                    )}
                    {error && <p role="alert" className="tr-error">{error}</p>}
                </div>
                {error && <button type="button" className="tr-link" onClick={onUpdated}>Start this quiz again</button>}
            </div>
        </div>
    );
}
