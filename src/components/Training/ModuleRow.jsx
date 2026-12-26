// One module in a list. Pressing it opens its guide.
export default function ModuleRow({ module, onOpen }) {
    return (
        <button type="button" className="tr-module" onClick={() => onOpen(module.id)}>
            <span className={module.done ? "tr-dot tr-yes" : "tr-dot"} aria-hidden="true">{module.done ? "✓" : ""}</span>
            <span className="tr-about"><strong>{module.title}</strong>{module.summary}</span>
            <span className={module.done ? "tr-tag tr-yes" : "tr-tag"}>
                {module.done ? `Passed ${module.score}%` : `${module.minutes} min`}
            </span>
        </button>
    );
}
