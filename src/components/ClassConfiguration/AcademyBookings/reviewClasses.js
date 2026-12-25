// What still has to be chosen for a class before the lists can be saved.
export function missingChoice(item) {
    if (!item.weekly) return "";
    const missing = [
        !item.program && "program",
        !item.years.length && "year",
        !item.days.length && "day",
    ].filter(Boolean);
    return missing.length ? `Choose a ${missing.join(", ")}` : "";
}

// New classes that need an answer come first, then the other weekly classes.
export function groupClasses(classes) {
    return {
        toAnswer: classes.filter((item) => item.weekly && !item.checked_before && item.unclear),
        weekly: classes.filter((item) => item.weekly && (item.checked_before || !item.unclear)),
        skipped: classes.filter((item) => !item.weekly),
    };
}

export function plural(count, word, many = `${word}s`) {
    return `${count} ${count === 1 ? word : many}`;
}

export function savedMessage(result) {
    const parts = [
        `${plural(result.students, "student")} in ${plural(result.classes, "weekly class", "weekly classes")}.`,
        `${result.joined} joined and ${result.left} left since the last upload.`,
    ];
    if (result.added_to_class_list.length) {
        parts.push(`Added to this term's class list: ${result.added_to_class_list.join(", ")}.`);
    }
    if (result.without_login) {
        parts.push(`${plural(result.without_login, "student")} could not be matched to a Gem AI login.`);
    }
    return parts;
}

// A class that is taught without quizzes or booklets.
export const NO_PROGRAM = "none";

const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

// The chatbot finds booklets by folder name: program, then year, then term.
// Says which of a class's folders are missing. folders is null until known.
export function missingFolders(item, folders, termName) {
    if (!folders || !item.weekly || !item.program || item.program === NO_PROGRAM) return "";
    const term = /term\s*\d+/i.exec(termName || "")?.[0];
    const missing = item.years.flatMap((year) => {
        const found = folders.filter((folder) => same(folder.program, item.program) && same(folder.year, year));
        if (!found.length) return [`${item.program} > ${year}`];
        const squash = (text) => text.replace(/\s+/g, "").toLowerCase();
        const hasTerm = !term || found.some((folder) => folder.terms.some((name) => squash(name) === squash(term)));
        return hasTerm ? [] : [`${item.program} > ${year} > ${term}`];
    });
    return missing.length ? `No booklet folder in Google Drive yet: ${missing.join(", ")}` : "";
}

export function clearedMessage(result) {
    const parts = [
        `Cleared ${plural(result.classes, "class", "classes")} and ${plural(result.enrolments, "enrolment")}.`,
    ];
    if (result.kept_in_class_list.length) {
        parts.push(`Still in the term's class list, because they have topics or quizzes: ${result.kept_in_class_list.join(", ")}.`);
    }
    return parts;
}
