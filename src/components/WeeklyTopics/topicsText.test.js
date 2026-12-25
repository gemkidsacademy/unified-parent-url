import assert from "node:assert/strict";
import test from "node:test";
import { changeLines, copyLines, matchTerms, termLabel } from "./topicsText.js";

test("a term is named with its year once", () => {
    assert.equal(termLabel({ name: "Term 1", year: 2027 }), "Term 1 2027");
    assert.equal(termLabel({ name: "Term 1 2027", year: 2027 }), "Term 1 2027");
});

test("the check names new classes and quizzes that stay", () => {
    assert.deepEqual(changeLines({ added: 1, changed: [], new_classes: [], quizzes_made: 0 }),
        ["1 new topic, 0 changed topics."]);
    assert.deepEqual(changeLines({ added: 0, changed: [{}, {}], new_classes: ["OC Year 5 Friday"], quizzes_made: 1 }), [
        "0 new topics, 2 changed topics.",
        "Also added to the class list: OC Year 5 Friday.",
        "1 changed topic already has a quiz, which stays as it is.",
    ]);
});

test("a copy names the classes that got nothing", () => {
    assert.deepEqual(copyLines({ copied: 2, kept: 1, without: ["NAPLAN Year 3 Monday"] }),
        ["2 empty weeks filled, 1 topic of your own kept.", "Nothing to copy for NAPLAN Year 3 Monday."]);
});

test("terms are matched by number, then year", () => {
    const mine = [{ id: 1, name: "Term 1", year: 2027 }, { id: 2, name: "Term 2", year: 2027 }, { id: 3, name: "Summer", year: 2027 }];
    const theirs = [{ id: 8, name: "Term 1", year: 2026 }, { id: 9, name: "Term 1 2027", year: 2027 }, { id: 7, name: "Term 2", year: 2026 }];
    assert.deepEqual(matchTerms(mine, theirs), { 1: "9", 2: "7", 3: "" });
});
