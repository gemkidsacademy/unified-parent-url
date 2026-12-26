import { useEffect, useState } from "react";
import CentrePicker from "../WeeklyTopics/CentrePicker";
import { getJson, postJson } from "../WeeklyTopics/topicsApi";
import "./ClearBookings.css";

// "takes" is what the server deletes along with a kind.
const KINDS = [
    { kind: "events", one: "interview event", label: "Interview events", takes: ["hours", "interviews"],
        note: "Also deletes their teacher hours, class allocations, invitations and bookings." },
    { kind: "hours", one: "set of teacher interview hours", many: "sets of teacher interview hours",
        label: "Teacher interview hours", takes: ["interviews"], note: "Also deletes the interview bookings." },
    { kind: "interviews", one: "interview booking", label: "Interview bookings", takes: [] },
    { kind: "homework", one: "homework support answer", label: "Homework support answers", takes: [] },
];

const inWords = (counts, kinds) => new Intl.ListFormat("en-AU").format(
    kinds.filter(({ kind }) => counts[kind])
        .map(({ kind, one, many }) => `${counts[kind]} ${counts[kind] === 1 ? one : many || `${one}s`}`)
);

function CentreBookings({ centre }) {
    const [counts, setCounts] = useState(null);
    const [chosen, setChosen] = useState([]);
    const [confirming, setConfirming] = useState(false);
    const [busy, setBusy] = useState(false);
    const [cleared, setCleared] = useState("");
    const [error, setError] = useState("");
    const code = centre.center_code;
    const taken = KINDS.filter(({ kind }) => chosen.includes(kind)).flatMap(({ takes }) => takes);
    const kinds = KINDS.filter(({ kind }) => chosen.includes(kind) || taken.includes(kind));

    useEffect(() => {
        getJson(`/bookings/count?center_code=${encodeURIComponent(code)}`)
            .then(setCounts, (e) => setError(e.message));
    }, [code]);

    const choose = (kind, on) => {
        setChosen(on ? [...chosen, kind] : chosen.filter((item) => item !== kind));
        setConfirming(false);
        setCleared("");
    };

    const clear = async () => {
        setBusy(true);
        setError("");
        try {
            const result = await postJson("/bookings/clear", {
                center_code: code, ...Object.fromEntries(chosen.map((kind) => [kind, true])),
            });
            setCleared(`Deleted ${inWords(result, kinds)} for ${centre.center_name}.`);
            setCounts({ ...counts, ...Object.fromEntries(kinds.map(({ kind }) => [kind, 0])) });
            setChosen([]);
        } catch (e) {
            setError(e.message);
        } finally {
            setConfirming(false);
            setBusy(false);
        }
    };

    return (
        <>
            {error && <p role="alert" className="cb-error">{error}</p>}
            {counts && (
                <fieldset disabled={busy}>
                    <legend>What to clear</legend>
                    {KINDS.map(({ kind, label, note }) => (
                        <div key={kind} className="cb-choice">
                            <label>
                                <input type="checkbox" checked={chosen.includes(kind) || taken.includes(kind)}
                                    disabled={!counts[kind] || taken.includes(kind)}
                                    onChange={(e) => choose(kind, e.target.checked)} />
                                {label} ({counts[kind]})
                            </label>
                            {note && <small>{note}</small>}
                        </div>
                    ))}
                </fieldset>
            )}
            {confirming ? (
                <div role="group" aria-label="Confirm clearing" className="cb-error">
                    <p>
                        This deletes {inWords(counts, kinds)} for {centre.center_name}, real ones included.
                        It cannot be undone, and families are not told.
                    </p>
                    <button type="button" className="cb-danger" disabled={busy} onClick={clear}>Yes, delete them</button>
                    <button type="button" className="cb-keep" disabled={busy}
                        onClick={() => setConfirming(false)}>Keep them</button>
                </div>
            ) : counts && (
                <button type="button" className="cb-danger" disabled={!chosen.length}
                    onClick={() => setConfirming(true)}>
                    Clear bookings
                </button>
            )}
            {cleared && <p role="status" className="cb-done">{cleared}</p>}
        </>
    );
}

// Removes a centre's bookings after testing. For the main admin only.
export default function ClearBookings() {
    const [centre, setCentre] = useState(null);
    return (
        <section className="clear-bookings">
            <h2>Clear bookings</h2>
            <p>
                Use this after testing, before a term starts. Homework weeks and times, students, teachers and
                logins always stay.
            </p>
            <CentrePicker onChoose={setCentre} />
            {centre && <CentreBookings key={centre.center_code} centre={centre} />}
        </section>
    );
}
