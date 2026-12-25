import test from "node:test";
import assert from "node:assert/strict";
import { notices, rowsToText, showDate, shuffled, textToRows, toDo } from "./trainingText.js";

const teacher = {
    name: "Tina", missing: [], left: 0, signed: "Tina", late: false, deadline: null,
    check: { status: "cleared", type: "Blue card", expiry: "2027-03-01", ends_soon: false },
};

test("dates do not move with the reader's time zone", () => {
    assert.equal(showDate("2027-03-01"), "1 March 2027");
    assert.equal(showDate("2027-03-01T23:30:00"), "1 March 2027");
});

test("a finished teacher has nothing to do", () => {
    assert.deepEqual(toDo(teacher), []);
    assert.deepEqual(notices([teacher]), []);
});

test("what is left is listed for the teacher and the admin", () => {
    const starting = { ...teacher, missing: ["courses"], left: 1, signed: null, check: { status: "missing" } };
    assert.deepEqual(toDo(starting, true), [
        "Your centre admin chooses your courses", "1 module to finish",
        "Sign the teacher agreement", "Your centre admin records your safety check",
    ]);
    assert.equal(toDo(starting)[0], "Choose their courses");
});

test("an admin hears about checks first, then late training", () => {
    const list = notices([
        { ...teacher, name: "Late", late: true, deadline: "2027-02-01" },
        { ...teacher, name: "Soon", check: { ...teacher.check, ends_soon: true } },
        { ...teacher, name: "Gone", check: { ...teacher.check, status: "expired" } },
    ]);
    assert.deepEqual(list.map((line) => line.split(":")[0]), ["Gone", "Soon", "Late"]);
});

test("a guide part survives being edited as text", () => {
    const rows = [["Do", "Don't"], ["", "Shout"], ["Smile", "Frown"]];
    assert.deepEqual(textToRows(rowsToText(rows)), rows);
    assert.deepEqual(textToRows("One\n\n  Two  \n"), [["One"], ["Two"]]);
});

test("shuffling keeps every answer", () => {
    const list = ["a", "b", "c", "d"];
    assert.deepEqual(shuffled(list).sort(), list);
    assert.deepEqual(list, ["a", "b", "c", "d"]);
});
