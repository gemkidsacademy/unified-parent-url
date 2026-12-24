import { getAccessToken } from "./authToken";

// Opens another Gem Kids site with the staff member already logged in.
//
// The other site says when it is ready, and only then gets the login token, and
// only if it really is our site. Browser messages are used so that the token
// never appears in an address or browsing history. Without a reply the other
// site shows its normal login. The other halves are portalLogin.js in
// KrishChatBot and in Exam_module.
function openSignedIn(site, path, readyMessage, loginMessage) {
  const domain = window.location.hostname.endsWith(".com")
    ? "gemkidsacademy.com"
    : "gemkidsacademy.com.au";
  const origin = `https://${site}.${domain}`;

  const opened = window.open(origin + path, "_blank");
  if (!opened) return;

  const handleMessage = (event) => {
    if (event.source !== opened || event.origin !== origin) return;
    if (event.data?.type !== readyMessage) return;
    window.removeEventListener("message", handleMessage);
    opened.postMessage({ type: loginMessage, token: getAccessToken() }, origin);
  };
  window.addEventListener("message", handleMessage);
}

export const openChatbotAsTeacher = () =>
  openSignedIn("chatbot", "/teacher", "gemkids-chatbot-ready", "gemkids-teacher-login");

export const openExamSite = () =>
  openSignedIn("exam", "/", "gemkids-exam-ready", "gemkids-staff-login");
