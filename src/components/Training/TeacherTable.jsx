import { showDate, toDo } from "./trainingText";

// Who is ready to teach at one centre.
export default function TeacherTable({ teachers, onChoose }) {
    if (!teachers.length) return <p>This centre has no teacher logins yet.</p>;
    return (
        <table className="tr-table">
            <thead>
                <tr>{["Teacher", "Training", "Safety check", "Status", ...(onChoose ? ["Set up"] : [])].map((name) => (
                    <th scope="col" key={name}>{name}</th>
                ))}</tr>
            </thead>
            <tbody>
                {teachers.map((teacher) => {
                    const { check, modules, left } = teacher;
                    return (
                        <tr key={teacher.id}>
                            <td data-label="Teacher"><strong>{teacher.name}</strong>{teacher.relief_only && ", relief"}</td>
                            <td data-label="Training">
                                {modules.length - left} of {modules.length} modules{teacher.signed && ", signed"}
                            </td>
                            <td data-label="Safety check">
                                {check.status === "missing" ? "Not recorded"
                                    : `${check.status === "expired" ? "Ran out" : "Cleared until"} ${showDate(check.expiry)}`}
                            </td>
                            <td data-label="Status">
                                {teacher.ready ? <span className="tr-tag tr-yes">Ready to teach</span> : (
                                    <details>
                                        <summary><span className="tr-tag tr-no">Not ready yet</span></summary>
                                        <ul>{toDo(teacher).map((item) => <li key={item}>{item}</li>)}</ul>
                                    </details>
                                )}
                            </td>
                            {onChoose && (
                                <td data-label="Set up">
                                    <button type="button" className="tr-link" aria-label={`Set up ${teacher.name}`}
                                        onClick={() => onChoose(teacher.id)}>Set up</button>
                                </td>
                            )}
                        </tr>
                    );
                })}
            </tbody>
        </table>
    );
}
