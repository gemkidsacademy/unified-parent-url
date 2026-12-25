import { useEffect, useState } from "react";
import CentrePicker from "../WeeklyTopics/CentrePicker";
import { getJson, postJson } from "../WeeklyTopics/topicsApi";
import "./ClearBookings.css";

const KINDS = [
    ["interviews", "interview booking", "Interview bookings"],
    ["homework", "homework support answer", "Homework support answers"],
];

const inWords = (counts, kinds) => kinds
    .map(([kind, one]) => `${counts[kind]} ${one}${counts[kind] === 1 ? "" : "s"}`)
    .join(" and ");

function CentreBookings({ centre }) {
    const [counts, setCounts] = useState(null);
    const [chosen, setChosen] = useState([]);
    const [confirming, setConfirming] = useState(false);
    const [busy, setBusy] = useState(false);
    const [cleared, setCleared] = useState("");
    const [error, setError] = useState("");
    const code = centre.center_code;
    const kinds = KINDS.filter(([kind]) => chosen.includes(kind));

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
            setCounts({ ...counts, ...Object.fromEntries(chosen.map((kind) => [kind, 0])) });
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
                    {KINDS.map(([kind, , label]) => (
                        <label key={kind} className="cb-choice">
                            <input type="checkbox" checked={chosen.includes(kind)} disabled={!counts[kind]}
                                onChange={(e) => choose(kind, e.target.checked)} />
                            {label} ({counts[kind]})
                        </label>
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
                Use this after testing, before a term starts. Interview events, teacher hours, homework weeks,
                students and logins stay, so families can book again.
            </p>
            <CentrePicker onChoose={setCentre} />
            {centre && <CentreBookings key={centre.center_code} centre={centre} />}
        </section>
    );
}
