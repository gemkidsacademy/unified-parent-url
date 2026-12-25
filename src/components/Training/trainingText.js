// The words and small rules of the training pages.

const long = new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

// "2027-03-01" as "1 March 2027".
export const showDate = (day) => long.format(new Date(`${day.slice(0, 10)}T00:00:00Z`));

export const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

// What still stands between a teacher and their first class. "you" is true on
// the teacher's own page.
export function toDo(teacher, you = false) {
    const list = [];
    const check = teacher.check;
    if (teacher.missing.includes("courses")) {
        list.push(you ? "Your centre admin chooses your courses" : "Choose their courses");
    }
    if (teacher.missing.includes("safety")) {
        list.push(you ? "Head office adds the safety page for your state" : "Head office adds a safety page for this state");
    }
    if (teacher.left) list.push(`${plural(teacher.left, "module")} to finish`);
    if (!teacher.signed) list.push(you ? "Sign the teacher agreement" : "Teacher agreement not signed");
    if (check.status === "missing") {
        list.push(you ? "Your centre admin records your safety check" : "Record their safety check");
    }
    if (check.status === "expired") {
        list.push(`${you ? "Your" : "Their"} ${check.type} ran out on ${showDate(check.expiry)}`);
    }
    return list;
}

// What an admin should know about, most urgent first.
export function notices(teachers) {
    const list = [];
    for (const { name, check } of teachers) {
        if (check.status === "expired") list.push(`${name}: ${check.type} ran out on ${showDate(check.expiry)}.`);
    }
    for (const { name, check } of teachers) {
        if (check.ends_soon) list.push(`${name}: ${check.type} runs out on ${showDate(check.expiry)}. It is time to renew.`);
    }
    for (const { name, late, deadline } of teachers) {
        if (late) list.push(`${name}: training was due on ${showDate(deadline)}.`);
    }
    return list;
}

// A guide part as lines of text to edit, and back again.
export const rowsToText = (rows) => rows.map((row) => row.join(" | ")).join("\n");
export const textToRows = (text) => text.split("\n").filter((line) => line.trim())
    .map((line) => line.split("|").map((cell) => cell.trim()));

export const KINDS = {
    text: ["Text", "Each line is a paragraph."],
    list: ["Bullet points", "One point on each line."],
    steps: ["Numbered steps", "One step on each line."],
    table: ["Table", "One row on each line, with | between the columns. The first line is the heading row."],
    say: ["Better words", "On each line: what not to say | what to say."],
    numbers: ["Phone numbers", "On each line: who | number."],
};

// A copy of the list in a random order.
export function shuffled(list) {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}
