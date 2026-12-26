import { useState } from "react";
import CentrePicker from "./CentrePicker";
import WeeklyTopics from "./WeeklyTopics";

// Weekly topics of any centre, for the main admin.
export default function CentreTopics() {
    const [centre, setCentre] = useState(null);
    return (
        <>
            <CentrePicker onChoose={setCentre} />
            {centre && <WeeklyTopics key={centre.center_code} loggedInUser={centre} />}
        </>
    );
}
