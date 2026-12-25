import test from "node:test";
import assert from "node:assert/strict";
import { groupClasses, missingChoice, savedMessage } from "./reviewClasses.js";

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
