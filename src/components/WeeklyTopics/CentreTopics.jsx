import { useEffect, useState } from "react";
import WeeklyTopics from "./WeeklyTopics";
import { getJson } from "./topicsApi";

// Weekly topics of any centre, for the main admin.
export default function CentreTopics() {
    const [centres, setCentres] = useState([]);
    const [code, setCode] = useState("");
    const [error, setError] = useState("");

    useEffect(() => {
        getJson("/centers/get-all-centers").then((data) => setCentres(
            data.centers.sort((a, b) => a.center_name.localeCompare(b.center_name))
        ), (e) => setError(e.message));
    }, []);

    const centre = centres.find((item) => item.center_code === code);
    return (
        <>
            <label className="wt-field wt-centre">
                Centre
                <select value={code} onChange={(e) => setCode(e.target.value)}>
                    <option value="">Choose a centre</option>
                    {centres.map((item) => (
                        <option key={item.center_code} value={item.center_code}>{item.center_name}</option>
                    ))}
                </select>
            </label>
            {error && <p role="alert">{error}</p>}
            {centre && <WeeklyTopics key={code} loggedInUser={centre} />}
        </>
    );
}
