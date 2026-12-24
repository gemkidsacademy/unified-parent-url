import { API_BASE_URL } from "../../config/api";

export class LoginEnded extends Error {}

// The login token is added by authToken.js.
export async function healthRequest(path = "", options = {}) {
  const response = await fetch(`${API_BASE_URL}/health-dashboard${path}`, {
    ...options,
    headers: { "Content-Type": "application/json" },
  });
  const data = await response.json().catch(() => null);
  if (response.status === 401 || response.status === 403) throw new LoginEnded();
  if (!response.ok) {
    throw new Error(typeof data?.detail === "string" ? data.detail : "Something went wrong. Please try again.");
  }
  return data;
}
