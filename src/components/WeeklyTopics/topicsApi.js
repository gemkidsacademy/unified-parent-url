const server = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

// Sends one request. An error's message is for the person using the page.
export async function send(path, options = {}) {
    let response;
    try {
        response = await fetch(`${server}${path}`, options);
    } catch {
        throw new Error("Gem AI could not be reached. Please try again.");
    }
    if (response.ok) return response;
    const data = await response.json().catch(() => ({}));
    throw new Error(typeof data.detail === "string" ? data.detail : "Something went wrong. Please try again.");
}

export async function getJson(path) {
    return (await send(path)).json();
}

export async function postJson(path, body) {
    const response = await send(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });
    return response.json();
}
