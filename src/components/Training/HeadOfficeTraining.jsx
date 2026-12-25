import { useEffect, useState } from "react";
import "./Training.css";
import CentreTraining from "./CentreTraining";
import EditModule from "./EditModule";
import TeacherTable from "./TeacherTable";
import { getJson, postJson } from "./trainingApi";
import { plural, showDate } from "./trainingText";

// Training at every centre, for the main admin.
export default function HeadOfficeTraining() {
    const [data, setData] = useState(null);
    const [centre, setCentre] = useState(null);
    const [module, setModule] = useState(null);
    const [asking, setAsking] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const load = () => getJson("/training/overview").then(setData, (e) => setError(e.message));
    useEffect(() => {
        load();
    }, []);

    const attempt = async (work) => {
        setError("");
        setMessage("");
        try {
            await work();
        } catch (e) {
            setError(e.message);
        }
    };
    const setOpen = (open) => attempt(async () => {
        setData(await postJson("/training/open", { open }));
        setAsking(false);
    });

    if (module) {
        return (
            <div className="training">
                <EditModule module={module} onClose={() => setModule(null)} onSaved={(saved) => {
                    setModule(null);
                    setMessage(`"${saved.title}" is saved.`);
                    load();
                }} />
            </div>
        );
    }
    if (centre) {
        return (
            <>
                <button type="button" className="tr-link" onClick={() => { setCentre(null); load(); }}>← All centres</button>
                <CentreTraining centerCode={centre} />
            </>
        );
    }
    return (
        <div className="training">
            <h2>Teacher training</h2>
            {error && <p role="alert" className="tr-error">{error}</p>}
            {message && <p role="status" className="tr-note">{message}</p>}
            {!data && !error && <p role="status">Loading…</p>}
            {data && (
                <>
                    <section className="tr-card" aria-label="Open to teachers">
                        <h3>{data.opened_at ? `Open to teachers since ${showDate(data.opened_at)}` : "Not open to teachers yet"}</h3>
                        <p>
                            {data.opened_at
                                ? `Teachers who had a login before that day have ${data.days / 7} weeks to finish. New teachers finish before their first class.`
                                : `Teachers can't see the Training tab. When you open it, current teachers get ${data.days / 7} weeks to finish.`}
                        </p>
                        {asking ? (
                            <>
                                <p>
                                    {data.opened_at
                                        ? "Close training? The tab disappears for teachers. Their progress is kept, and the weeks start again when you reopen it."
                                        : "Open training for teachers at every centre now?"}
                                </p>
                                <button type="button" className="card-btn" onClick={() => setOpen(!data.opened_at)}>
                                    {data.opened_at ? "Yes, close it" : "Yes, open it"}
                                </button>
                                <button type="button" className="tr-link" onClick={() => setAsking(false)}>Cancel</button>
                            </>
                        ) : (
                            <button type="button" className={data.opened_at ? "tr-link" : "card-btn"} onClick={() => setAsking(true)}>
                                {data.opened_at ? "Close training" : "Open training to teachers"}
                            </button>
                        )}
                    </section>
                    <h3>Centres</h3>
                    {data.centres.map((item) => {
                        const ready = item.teachers.filter((teacher) => teacher.ready).length;
                        return (
                            <details className="tr-card" key={item.center_code}>
                                <summary>
                                    <strong>{item.center_name}</strong>: {ready} of {plural(item.teachers.length, "teacher")} ready
                                </summary>
                                <TeacherTable teachers={item.teachers} />
                                <button type="button" className="tr-link" onClick={() => setCentre(item.center_code)}>
                                    Set up teachers at {item.center_name}
                                </button>
                            </details>
                        );
                    })}
                    <h3>Modules</h3>
                    <p>Open one to change its guide or its quiz.</p>
                    {data.modules.map((item) => (
                        <button type="button" className="tr-module" key={item.id} onClick={() => attempt(async () => {
                            setModule(await getJson(`/training/modules/${item.id}`));
                            window.scrollTo(0, 0);
                        })}>
                            <span className="tr-about"><strong>{item.title}</strong></span>
                            <span className={item.live ? "tr-tag tr-yes" : "tr-tag"}>{item.live ? "Teachers can see it" : "Hidden"}</span>
                        </button>
                    ))}
                </>
            )}
        </div>
    );
}
