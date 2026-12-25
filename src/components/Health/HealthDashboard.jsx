import { useCallback, useEffect, useState } from "react";
import { GROUPS, HISTORY_DAYS, STATUS, byUrgency, dailyHistory, formatDay, formatMoment, headline } from "./health";
import { LoginEnded, healthRequest } from "./healthApi";
import "./HealthDashboard.css";

// The Health tab of SuperAdminHome.jsx.
// Backend: health_dashboard.py in gamified_quiz_backend.

function StatusBadge({ status }) {
  return (
    <span className={`health-badge health-${status}`}>
      <span className="health-icon" aria-hidden="true">{STATUS[status].icon}</span>
      {STATUS[status].label}
    </span>
  );
}

function History({ days }) {
  const words = ({ day, status }) => `${formatDay(day)}: ${status ? STATUS[status].label : "not checked"}`;
  const problems = days.filter((d) => d.status === "critical" || d.status === "warning");
  return (
    <span className="health-history" role="img" aria-label={problems.length ? problems.map(words).join(", ") : "No problems recorded"}>
      {days.map((d) => (
        <span key={d.day} className={`health-day health-${d.status || "none"}`} title={words(d)} />
      ))}
    </span>
  );
}

function Alerts({ alerts }) {
  return (
    <section className="health-card" aria-labelledby="health-alerts">
      <h2 id="health-alerts">What needs attention</h2>
      {alerts.length === 0 && <p className="health-muted">Nothing right now.</p>}
      <ul className="health-alerts">
        {alerts.map((alert) => (
          <li key={alert.id}>
            <StatusBadge status={alert.status} />
            <div>
              <p className="health-alert-name">
                <strong>{alert.name}</strong> <span className="health-muted">{alert.used_for}</span>
              </p>
              <p>{alert.detail}{alert.action ? ` ${alert.action}` : ""}</p>
            </div>
            {alert.date && <time dateTime={alert.date}>{formatDay(alert.date)}</time>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Group({ group, checks, history }) {
  if (!checks.length) return null;
  return (
    <section className="health-card" aria-labelledby={`health-${group.id}`}>
      <h2 id={`health-${group.id}`}>{group.title}</h2>
      <p className="health-muted">{group.note}</p>
      <div className="health-table">
        <table>
          <thead>
            <tr>
              <th>Status</th>
              <th>Name</th>
              <th>What we found</th>
              <th>Last {HISTORY_DAYS} days</th>
            </tr>
          </thead>
          <tbody>
            {byUrgency(checks).map((check) => (
              <tr key={check.id}>
                <td><StatusBadge status={check.status} /></td>
                <td><strong>{check.name}</strong><span className="health-muted">{check.used_for}</span></td>
                <td>{check.detail}{check.date && <span className="health-muted">{group.id === "ai" ? "Switch-off" : "Support ends"}: {formatDay(check.date)}</span>}</td>
                <td><History days={dailyHistory(history, check.id)} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function EmailAlerts({ setting, onChange, busy, error }) {
  const [email, setEmail] = useState(setting.email || "");
  const save = (event) => {
    event.preventDefault();
    onChange(setting.on ? { on: false } : { on: true, email: email.trim() });
  };
  return (
    <section className="health-card" aria-labelledby="health-email">
      <h2 id="health-email">Email me about urgent problems</h2>
      <p className="health-muted" role="status">
        {setting.on
          ? `On. Emails go to ${setting.email}, once for each new "Act now" problem.`
          : "Off. Turn it on to get one email for each new \"Act now\" problem. We'll send a test email first."}
      </p>
      <form className="health-email" onSubmit={save}>
        {!setting.on && (
          <label>
            Email address
            <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
          </label>
        )}
        <button type="submit" className="health-secondary" disabled={Boolean(busy)}>
          {busy === "Saving..." ? busy : setting.on ? "Turn off emails" : "Turn on emails"}
        </button>
      </form>
      {error && <p className="health-error" role="alert">{error}</p>}
    </section>
  );
}

const OUTSIDE_MONITOR = "https://dashboard.uptimerobot.com/monitors";

// UptimeRobot keeps checking when Gem AI itself is down.
function OutsideMonitor() {
  return (
    <section className="health-card health-outside" aria-labelledby="health-outside">
      <div>
        <h2 id="health-outside">Outside monitoring</h2>
        <p className="health-muted">
          UptimeRobot opens your sites and servers every 5 minutes, even when Gem AI is down. It has its own login.
        </p>
      </div>
      <a className="health-link" href={OUTSIDE_MONITOR} target="_blank" rel="noreferrer">Open UptimeRobot</a>
    </section>
  );
}

function HealthDashboard({ onLoginEnded }) {
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");
  const [emailError, setEmailError] = useState("");
  const [busy, setBusy] = useState("Loading...");

  // Problems show beside what was pressed: showError says where.
  const ask = useCallback((path, options, showError = setError) => healthRequest(path, options).then(
    (data) => {
      setReport(data);
      setError("");
      setEmailError("");
      setBusy("");
      return data;
    },
    (problem) => {
      if (problem instanceof LoginEnded) onLoginEnded();
      else showError(problem instanceof TypeError ? "Couldn't reach the server. Please try again." : problem.message);
      setBusy("");
      return null;
    },
  ), [onLoginEnded]);

  const checkNow = useCallback(() => {
    setBusy("Checking...");
    return ask("/check", { method: "POST" });
  }, [ask]);

  const setEmails = (choice) => {
    setBusy("Saving...");
    ask("/email-alerts", { method: "PUT", body: JSON.stringify(choice) }, setEmailError);
  };

  useEffect(() => {
    // The first visit ever has nothing to show yet, so it checks right away.
    ask().then((data) => data && !data.ran_at && checkNow());
  }, [ask, checkNow]);

  const checks = report?.checks || [];
  const summary = report?.ran_at ? headline(checks) : null;
  const list = report?.openai_list;

  return (
    <div className="health-page">
      <section className={`health-card health-summary health-${summary?.status || "none"}`} aria-live="polite">
        <span className="health-icon" aria-hidden="true">{summary ? STATUS[summary.status].icon : "…"}</span>
        <div>
          <h2>{summary ? summary.title : busy ? "Checking Gem AI" : "Not checked yet"}</h2>
          <p>
            {summary
              ? `${summary.note} Last checked ${formatMoment(report.ran_at)}. It checks itself every 6 hours.`
              : "The first check takes up to a minute."}
          </p>
        </div>
        <button type="button" className="health-primary" disabled={Boolean(busy)} onClick={checkNow}>
          {busy || "Check now"}
        </button>
      </section>
      {error && <p className="health-error" role="alert">{error}</p>}
      {/* Not part of the report, so it is there when the report can't load. */}
      <OutsideMonitor />
      {summary && (
        <>
          <Alerts alerts={report.alerts.map((id) => checks.find((check) => check.id === id))} />
          {GROUPS.map((group) => (
            <Group key={group.id} group={group} history={report.history} checks={checks.filter((c) => c.group === group.id)} />
          ))}
          <EmailAlerts
            setting={report.email_alerts}
            busy={busy}
            error={emailError}
            onChange={setEmails}
          />
          <p className="health-muted health-source">
            AI switch-off dates come from <a href={list.url} target="_blank" rel="noreferrer">OpenAI's own list</a>
            {list.read_now
              ? ", read during the last check."
              : `. It couldn't be read during the last check, so these dates are from ${formatDay(list.read_at.slice(0, 10))}.`}
          </p>
        </>
      )}
    </div>
  );
}

export default HealthDashboard;
