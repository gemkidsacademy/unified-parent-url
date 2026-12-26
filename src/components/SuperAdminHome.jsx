import { useState } from "react";
import HealthDashboard from "./Health/HealthDashboard";
import ClearBookings from "./ClearBookings/ClearBookings";
import CentreTopics from "./WeeklyTopics/CentreTopics";
import HeadOfficeTraining from "./Training/HeadOfficeTraining";
import { openExamSite } from "../openSignedIn";
import "./AdminInterviewBooking.css";

// What a super admin sees at /admin. Centre admins see AdminInterviewBooking.
function SuperAdminHome({ admin, onLogout }) {
  const [tab, setTab] = useState("Health");
  return (
    <div className="admin-interview-page">
      <header className="admin-interview-header">
        <div className="admin-interview-header-inner">
          <div className="admin-interview-brand">
            <img
              src="https://gemkidsacademy.com.au/wp-content/uploads/2024/10/cropped-logo-4-1.png"
              alt="Gem Kids Academy"
            />
          </div>
          <div className="admin-header-info">
            <span className="admin-eyebrow">Super admin</span>
            <p className="admin-identity">{admin.full_name}</p>
            <button type="button" className="exam-management-link" onClick={openExamSite}>
              Open Exam Module
            </button>
          </div>
          <button type="button" className="admin-logout-button" onClick={onLogout}>
            Logout
          </button>
        </div>
      </header>
      <nav className="admin-tabs" aria-label="Super admin sections">
        {["Health", "Weekly topics", "Teacher training", "Clear bookings"].map((name) => (
          <button key={name} type="button" className={name === tab ? "admin-tab active" : "admin-tab"}
            aria-current={name === tab ? "page" : undefined} onClick={() => setTab(name)}>
            {name}
          </button>
        ))}
      </nav>
      <main className="admin-interview-main">
        {tab === "Health" && <HealthDashboard onLoginEnded={onLogout} />}
        {tab === "Weekly topics" && <CentreTopics />}
        {tab === "Teacher training" && <HeadOfficeTraining />}
        {tab === "Clear bookings" && <ClearBookings />}
      </main>
    </div>
  );
}

export default SuperAdminHome;
