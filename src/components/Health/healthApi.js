import { API_BASE_URL } from "../../config/api";
import { getAccessToken, restoreAccessToken } from "../../authToken";

// The super admin's login is kept apart from the portal's own (authToken.js),
// so opening this page doesn't sign anyone out of the centre admin page.
const TOKEN_KEY = "gemkids_health_token";

export const hasHealthLogin = () => Boolean(sessionStorage.getItem(TOKEN_KEY));
export const endHealthLogin = () => sessionStorage.removeItem(TOKEN_KEY);

export async function signIn(username, password) {
  const portalToken = getAccessToken();
  let response;
  let data;
  try {
    response = await fetch(`${API_BASE_URL}/login-exam-module`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ student_id: username, password }),
    });
    data = await response.json().catch(() => null);
  } finally {
    restoreAccessToken(portalToken);
  }
  if (response.status === 401) throw new Error("That username or password isn't right.");
  if (!response.ok) throw new Error("Couldn't sign in. Please try again.");
  if (data?.user_type !== "SUPER_ADMIN") throw new Error("Only a super admin can open this page.");
  if (!data.access_token) throw new Error("The server didn't give a login. Please try again later.");
  sessionStorage.setItem(TOKEN_KEY, data.access_token);
}

export class LoginEnded extends Error {}

export async function healthRequest(path = "", options = {}) {
  const response = await fetch(`${API_BASE_URL}/health-dashboard${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${sessionStorage.getItem(TOKEN_KEY)}`,
    },
  });
  const data = await response.json().catch(() => null);
  if (response.status === 401 || response.status === 403) {
    endHealthLogin();
    throw new LoginEnded("Please sign in again.");
  }
  if (!response.ok) {
    throw new Error(typeof data?.detail === "string" ? data.detail : "Something went wrong. Please try again.");
  }
  return data;
}
