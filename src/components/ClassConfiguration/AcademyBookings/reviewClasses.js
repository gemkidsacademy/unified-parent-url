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
