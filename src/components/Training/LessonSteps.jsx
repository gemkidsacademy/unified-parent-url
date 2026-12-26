const STEPS = ["Read", "Quiz", "Done"];

// Where the teacher is in a module. now is the number of the current step.
export default function LessonSteps({ now }) {
    return (
        <ol className="tr-steps" aria-label="Steps of this module">
            {STEPS.map((step, n) => (
                <li key={step} className={n < now ? "tr-past" : undefined} aria-current={n === now ? "step" : undefined}>
                    {step}
                </li>
            ))}
        </ol>
    );
}
