import { useCallback, useState } from "react";
import EmailLogin from "./components/EmailLogin";
import ParentDashboard from "./components/ParentDashboard";
import ChatbotGamifiedQuiz from "./components/ChatbotGamifiedQuiz";
import GuestQuiz from "./components/GuestQuiz";
import DemoChatbot from "./components/DemoChatbot";
import AdminInterviewBooking from "./components/AdminInterviewBooking";
import InterviewAdminLogin from "./components/InterviewAdminLogin";
import AdminNotificationManagement from "./components/AdminNotificationManagement";
import SuperAdminHome from "./components/SuperAdminHome";
import ParentNotificationModal from "./components/ParentNotificationModal";
import { getActiveNotifications } from "./utils/getActiveNotifications";
import { API_BASE_URL } from "./config/api";
import { clearAccessToken } from "./authToken";

function App() {
  const [parentData, setParentData] = useState(() => {
    const storedData = localStorage.getItem("parentData");

    if (!storedData) {
      return null;
    }

    try {
      return JSON.parse(storedData);
    } catch (error) {
      console.error("APP: invalid stored parentData:", error);
      localStorage.removeItem("parentData");
      return null;
    }
  });
  // Captured once per page load from the invitation URL (e.g.
  // ?event_id=15&student_id=...). Kept in memory only (not localStorage) so
  // it can't leak between different parents sharing a browser/device.
  const [invitationEventId, setInvitationEventId] = useState(
    () => new URLSearchParams(window.location.search).get("event_id")
  );

  console.log(
    "APP EVENT DEBUG - URL:",
    window.location.href
  );

  console.log(
    "APP EVENT DEBUG - invitationEventId:",
    invitationEventId
  );
  const [pendingParentNotifications, setPendingParentNotifications] = useState([]);
  const [interviewAdminData, setInterviewAdminData] = useState(() => {
    const storedData = localStorage.getItem("interviewAdminData");
    return storedData ? JSON.parse(storedData) : null;
  });
  const isAdminInterviewBooking =
    window.location.pathname === "/admin";
  const isTeacherInterviewBooking =
    window.location.pathname === "/teachers";
  const isAdminNotifications =
    window.location.pathname === "/admin/notifications";
  // Super admins get the same page at /admin and /admin/health.
  const isHealth = window.location.pathname === "/admin/health";
  const isGamifiedQuiz =
    new URLSearchParams(window.location.search).get("view") ===
    "gamified-quiz";
  const isChatbot =
    new URLSearchParams(window.location.search).get("view") ===
    "chatbot";

  const handleLoginSuccess = async (data) => {
    console.log("APP: FULL LOGIN DATA:", data);
    console.log("APP: STUDENT DATA:", data?.student);
    console.log("APP: STUDENT ID:", data?.student?.student_id);
    console.log("APP: STUDENT NAME:", data?.student?.name);
    console.log("APP: PARENT EMAIL:", data?.student?.parent_email);

    localStorage.setItem("parentData", JSON.stringify(data));
    setParentData(data);

    try {
      const centerCode = data?.student?.center_code;

      const response = await fetch(
        `${API_BASE_URL}/notifications?center_code=${encodeURIComponent(centerCode)}`
      );
      const responseData = await response.json().catch(() => null);

      if (!response.ok || responseData?.status !== "success") {
        throw new Error(
          responseData?.detail || "Unable to load notifications."
        );
      }

      const notifications = Array.isArray(responseData.notifications)
        ? responseData.notifications
        : [];
      const mappedNotifications = notifications.map((notification) => ({
        id: notification.id,
        title: notification.title,
        text: notification.text,
        image: notification.image,
        displayMode: notification.displayMode,
        startDate: notification.startDate,
        endDate: notification.endDate,
        active: notification.active,
      }));

      setPendingParentNotifications(
        getActiveNotifications(
          mappedNotifications,
          responseData.center_time_zone
        )
      );
    } catch (error) {
      console.error("APP: failed to load parent notifications:", error);
    }
  };

  const handleLogout = () => {
    console.log("APP: logout");

    localStorage.removeItem("parentData");
    setParentData(null);
    setPendingParentNotifications([]);

    setInvitationEventId(null);

    window.history.replaceState(
      {},
      document.title,
      window.location.pathname
    );
  };

  const handleAdminLogout = useCallback(() => {
    console.log("APP: admin logout");
    localStorage.removeItem("interviewAdminData");
    clearAccessToken();
    setInterviewAdminData(null);
  }, []);

  const handleNotificationAcknowledge = () => {
    setPendingParentNotifications((notifications) =>
      notifications.slice(1)
    );
  };

  if (isAdminInterviewBooking || isTeacherInterviewBooking || isAdminNotifications || isHealth) {
    const allowedRoles = isTeacherInterviewBooking
      ? ["TEACHER"]
      : isHealth
        ? ["SUPER_ADMIN"]
        : isAdminNotifications
          ? ["CENTER_ADMIN"]
          : ["CENTER_ADMIN", "SUPER_ADMIN"];

    if (!allowedRoles.includes(interviewAdminData?.role)) {
      return (
        <InterviewAdminLogin
          onLoginSuccess={setInterviewAdminData}
          allowedRoles={allowedRoles}
        />
      );
    }

    if (interviewAdminData.role === "SUPER_ADMIN") {
      return <SuperAdminHome admin={interviewAdminData} onLogout={handleAdminLogout} />;
    }

    if (isAdminNotifications) {
      return <AdminNotificationManagement interviewAdminData={interviewAdminData} />;
    }

    return <AdminInterviewBooking onLogout={handleAdminLogout} />;
  }

  // The free quiz for families who are not enrolled.
  if (window.location.pathname === "/guest") {
    return <GuestQuiz />;
  }

  if (isGamifiedQuiz) {
    const storedParentData = localStorage.getItem("parentData");

    if (storedParentData) {
      const parsedParentData = JSON.parse(storedParentData);

      return (
        <ChatbotGamifiedQuiz
          parentData={parsedParentData}
          onBack={() => {
            window.close();
          }}
        />
      );
    }
  }

  if (isChatbot) {
    const storedParentData = localStorage.getItem("parentData");

    if (storedParentData) {
      const parsedParentData = JSON.parse(storedParentData);

      return (
        <DemoChatbot
          parentData={parsedParentData}
          onBack={() => {
            window.close();
          }}
        />
      );
    }
  }

  console.log("APP: parentData is:", parentData);

  if (parentData) {
    console.log("APP: rendering ParentDashboard");

    return (
      <>
        <ParentDashboard
          parentData={parentData}
          onLogout={handleLogout}
          invitationEventId={invitationEventId}
        />
        {pendingParentNotifications.length > 0 && (
          <ParentNotificationModal
            notification={pendingParentNotifications[0]}
            onAcknowledge={handleNotificationAcknowledge}
          />
        )}
      </>
    );
  }

  console.log("APP: rendering EmailLogin");

  return (
    <EmailLogin
      onLoginSuccess={handleLoginSuccess}
    />
  );
}

export default App;