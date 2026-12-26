// One part of a guide.
export default function GuidePart({ part }) {
    const { heading, kind, rows } = part;
    return (
        <section className="tr-part">
            {heading && <h3>{heading}</h3>}
            {kind === "text" && rows.map(([text], n) => <p key={n}>{text}</p>)}
            {kind === "list" && <ul className="tr-points">{rows.map(([text], n) => <li key={n}>{text}</li>)}</ul>}
            {kind === "steps" && <ol className="tr-path">{rows.map(([text], n) => <li key={n}>{text}</li>)}</ol>}
            {kind === "table" && (
                <table className="tr-table">
                    <thead><tr>{rows[0].map((cell, n) => <th scope="col" key={n}>{cell}</th>)}</tr></thead>
                    <tbody>
                        {rows.slice(1).map((row, n) => (
                            <tr key={n}>{row.map((cell, m) => <td key={m} data-label={rows[0][m]}>{cell}</td>)}</tr>
                        ))}
                    </tbody>
                </table>
            )}
            {kind === "say" && rows.map(([no, yes], n) => (
                <div className="tr-say" key={n}>
                    <div className="tr-no"><b>Instead of</b>{no}</div>
                    <div className="tr-yes"><b>Say</b>{yes}</div>
                </div>
            ))}
            {kind === "numbers" && (
                <div className="tr-numbers">
                    {rows.map(([who, number], n) => (
                        <div key={n}>{who}<a href={`tel:${number.replace(/\s/g, "")}`}>{number}</a></div>
                    ))}
                </div>
            )}
        </section>
    );
}
