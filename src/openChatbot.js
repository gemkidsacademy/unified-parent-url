import { getAccessToken } from "./authToken";

// Opens the chatbot with the teacher already logged in.
//
// The chatbot says when it is ready, and only then gets the login token, and
// only if it really is our chatbot. Browser messages are used so that the token
// never appears in an address or browsing history. Without a reply the chatbot
// shows its normal login. The other half is portalLogin.js in KrishChatBot.
export function openChatbotAsTeacher() {
  const chatbotOrigin = window.location.hostname.endsWith(".com")
    ? "https://chatbot.gemkidsacademy.com"
    : "https://chatbot.gemkidsacademy.com.au";

  const chatbot = window.open(`${chatbotOrigin}/teacher`, "_blank");
  if (!chatbot) return;

  const handleMessage = (event) => {
    if (event.source !== chatbot || event.origin !== chatbotOrigin) return;
    if (event.data?.type !== "gemkids-chatbot-ready") return;
    window.removeEventListener("message", handleMessage);
    chatbot.postMessage(
      { type: "gemkids-teacher-login", token: getAccessToken() },
      chatbotOrigin
    );
  };
  window.addEventListener("message", handleMessage);
}
