import { getJson, postJson, send } from "../WeeklyTopics/topicsApi";

export { getJson, postJson };

export async function putJson(path, body) {
    const response = await send(path, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });
    return response.json();
}
