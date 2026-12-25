import test from "node:test";
import assert from "node:assert/strict";
import { clearedMessage, groupClasses, missingChoice, missingFolders, savedMessage } from "./reviewClasses.js";

const item = (changes) => ({
    name: "A", weekly: true, program: "oc", years: ["Year 5"], days: ["Monday"],
    checked_before: false, unclear: false, ...changes,
});

test("a weekly class needs a program, year and day", () => {
    assert.equal(missingChoice(item()), "");
    assert.equal(missingChoice(item({ program: "", days: [] })), "Choose a program, day");
    assert.equal(missingChoice(item({ program: "", weekly: false })), "");
});

test("classes that need an answer stand apart, and stay there once answered", () => {
    const groups = groupClasses([
        item({ name: "clear" }), item({ name: "unclear", unclear: true }),
        item({ name: "homework", weekly: false }),
    ]);
    assert.deepEqual(groups.toAnswer.map((c) => c.name), ["unclear"]);
    assert.deepEqual(groups.weekly.map((c) => c.name), ["clear"]);
    assert.deepEqual(groups.skipped.map((c) => c.name), ["homework"]);
});

test("the result is said in words", () => {
    assert.deepEqual(savedMessage({
        students: 1, classes: 2, joined: 1, left: 0, added_to_class_list: ["oc Year 5 Monday"], without_login: 1,
    }), [
        "1 student in 2 weekly classes.",
        "1 joined and 0 left since the last upload.",
        "Added to this term's class list: oc Year 5 Monday.",
        "1 student could not be matched to a Gem AI login.",
    ]);
});

test("a class is checked against the chatbot's folders by name", () => {
    const folders = [
        { program: "OC ", year: "Year 5", terms: ["Term 1"] },
        { program: "Foundational", year: "Year 5", terms: ["term 1", "Term 2"] },
    ];
    const check = (changes, term = "Term 1 2027") => missingFolders(item(changes), folders, term);
    assert.equal(check(), "");
    assert.equal(check({ program: "foundational", years: ["year 5"] }), "");
    assert.equal(check({ years: ["Year 4", "Year 5"] }), "No booklet folder in Google Drive yet: oc > Year 4");
    assert.equal(check({}, "Term 2"), "No booklet folder in Google Drive yet: oc > Year 5 > Term 2");
    assert.equal(check({ program: "none", years: ["Year 11"] }), "");
    assert.equal(check({ years: ["Year 4"], weekly: false }), "");
    assert.equal(missingFolders(item({ years: ["Year 4"] }), null, "Term 1"), "");
});

test("clearing says what it kept", () => {
    assert.deepEqual(clearedMessage({ classes: 1, enrolments: 2, kept_in_class_list: [] }),
        ["Cleared 1 class and 2 enrolments."]);
    assert.match(clearedMessage({ classes: 1, enrolments: 2, kept_in_class_list: ["oc Year 5 Monday"] })[1],
        /oc Year 5 Monday/);
});
