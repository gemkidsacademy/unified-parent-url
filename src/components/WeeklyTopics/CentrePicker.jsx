import { useEffect, useState } from "react";
import { getJson } from "./topicsApi";
import "./WeeklyTopics.css";

// Lets the main admin choose a centre. onChoose gets the centre, or null.
export default function CentrePicker({ onChoose }) {
    const [centres, setCentres] = useState([]);
    const [error, setError] = useState("");

    useEffect(() => {
        getJson("/centers/get-all-centers").then((data) => setCentres(
            data.centers.sort((a, b) => a.center_name.localeCompare(b.center_name))
        ), (e) => setError(e.message));
    }, []);

    return (
        <>
            <label className="wt-field wt-centre">
                Centre
                <select defaultValue="" onChange={(e) => onChoose(
                    centres.find((item) => item.center_code === e.target.value) || null
                )}>
                    <option value="">Choose a centre</option>
                    {centres.map((item) => (
                        <option key={item.center_code} value={item.center_code}>{item.center_name}</option>
                    ))}
                </select>
            </label>
            {error && <p role="alert">{error}</p>}
        </>
    );
}
