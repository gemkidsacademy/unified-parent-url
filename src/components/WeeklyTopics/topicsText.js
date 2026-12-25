export function plural(count, word, many = `${word}s`) {
    return `${count} ${count === 1 ? word : many}`;
}

// "Term 1 2027", because each year has its own Term 1.
export function termLabel(term) {
    return /\b20\d\d\b/.test(term.name) ? term.name : `${term.name} ${term.year}`;
}

// What a file changes in one term, for the check before saving.
export function changeLines(change) {
    const lines = [`${plural(change.added, "new topic")}, ${plural(change.changed.length, "changed topic")}.`];
    if (change.new_classes.length) {
        lines.push(`Also added to the class list: ${change.new_classes.join(", ")}.`);
    }
    if (change.quizzes_made) {
        lines.push(`${plural(change.quizzes_made, "changed topic")} already ${
            change.quizzes_made === 1 ? "has a quiz, which stays as it is" : "have quizzes, which stay as they are"}.`);
    }
    return lines;
}

export function copyLines(copy) {
    const kept = copy.kept ? `, ${plural(copy.kept, "topic")} of your own kept` : "";
    const lines = [`${plural(copy.copied, "empty week")} filled${kept}.`];
    if (copy.without.length) lines.push(`Nothing to copy for ${copy.without.join(", ")}.`);
    return lines;
}

const number = (term) => /\d+/.exec(term.name)?.[0];

// The other centre's term that most likely goes with each of these terms: the
// same term number, in the same year if there is one, or else the newest.
export function matchTerms(terms, theirs) {
    return Object.fromEntries(terms.map((term) => {
        const alike = theirs.filter((other) => number(other) && number(other) === number(term));
        const best = alike.find((other) => other.year === term.year) || alike[alike.length - 1];
        return [term.id, best ? String(best.id) : ""];
    }));
}
