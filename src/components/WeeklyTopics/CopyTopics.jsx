import { useEffect, useState } from "react";
import { getJson, postJson } from "./topicsApi";
import { copyLines, matchTerms, plural, termLabel } from "./topicsText";

// Fills a centre's empty weeks with another centre's topics.
export default function CopyTopics({ center, terms, onCopied }) {
    const [centres, setCentres] = useState(null);
    const [source, setSource] = useState("");
    const [pairs, setPairs] = useState({});
    const [plan, setPlan] = useState(null);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        getJson(`/weekly-topics/centres?center_code=${encodeURIComponent(center)}`)
            .then((data) => setCentres(data.centres), (e) => setError(e.message));
    }, [center]);

    const from = centres?.find((item) => item.center_code === source);
    const chosen = terms.filter((term) => pairs[term.id])
        .map((term) => ({ from_term_id: Number(pairs[term.id]), to_term_id: term.id }));

    const copy = async (save) => {
        setBusy(true);
        setError("");
        try {
            const data = await postJson("/weekly-topics/copy", {
                center_code: center, from_center_code: source, terms: chosen, save,
            });
            setPlan(data);
            if (save) await onCopied();
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    };
    const copied = plan ? plan.terms.reduce((total, item) => total + item.copied, 0) : 0;

    return (
        <section className="wt-panel" aria-label="Copy from another centre">
            <h3>Copy from another centre</h3>
            <p>Only empty weeks are filled, so topics you already have stay. You confirm the copied ones below.</p>
            {centres?.length === 0 && <p className="wt-note">No other centre has topics yet.</p>}
            {centres?.length > 0 && (
                <label className="wt-field">
                    Centre
                    <select value={source} disabled={busy} onChange={(e) => {
                        const next = centres.find((item) => item.center_code === e.target.value);
                        setSource(e.target.value);
                        setPairs(next ? matchTerms(terms, next.terms) : {});
                        setPlan(null);
                    }}>
                        <option value="">Choose a centre</option>
                        {centres.map((item) => (
                            <option key={item.center_code} value={item.center_code}>{item.name}</option>
                        ))}
                    </select>
                </label>
            )}
            {from && terms.map((term) => (
                <label className="wt-field" key={term.id}>
                    Into {termLabel(term)}
                    <select value={pairs[term.id] || ""} disabled={busy} onChange={(e) => {
                        setPairs({ ...pairs, [term.id]: e.target.value });
                        setPlan(null);
                    }}>
                        <option value="">Don&apos;t copy</option>
                        {from.terms.map((other) => (
                            <option key={other.id} value={other.id}>
                                {termLabel(other)} ({plural(other.topics, "topic")})
                            </option>
                        ))}
                    </select>
                </label>
            ))}
            {error && <p role="alert" className="wt-error">{error}</p>}
            {plan && (
                <div className={plan.saved ? "wt-done" : "wt-note"} role="status">
                    <strong>{plan.saved ? "Copied." : "This is what will be copied:"}</strong>
                    {plan.terms.map((item, n) => (
                        <p key={n}>{item.term}: {copyLines(item).join(" ")}</p>
                    ))}
                </div>
            )}
            {from && !plan && (
                <button type="button" className="card-btn" disabled={busy || !chosen.length} onClick={() => copy(false)}>
                    Check
                </button>
            )}
            {plan && !plan.saved && copied > 0 && (
                <button type="button" className="card-btn" disabled={busy} onClick={() => copy(true)}>
                    Copy {plural(copied, "topic")}
                </button>
            )}
        </section>
    );
}
