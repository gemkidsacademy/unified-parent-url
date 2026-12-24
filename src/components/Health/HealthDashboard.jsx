import { useCallback, useEffect, useState } from "react";
import { GROUPS, HISTORY_DAYS, STATUS, byUrgency, dailyHistory, formatDay, formatMoment, headline } from "./health";
import { LoginEnded, endHealthLogin, hasHealthLogin, healthRequest, signIn } from "./healthApi";
import "../InterviewAdminLogin.css";
import "./HealthDashboard.css";

// Super admins only: gemai.gemkidsacademy.com.au/admin/health
// Backend: health_dashboard.py in gamified_quiz_backend.

const LOGO = "https://gemkidsacademy.com.au/wp-content/uploads/2024/10/cropped-logo-4-1.png";

function SignIn({ message, onDone }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(message);
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await signIn(username.trim(), password);
      onDone();
    } catch (problem) {
      setError(problem instanceof TypeError ? "Couldn't reach the server. Please try again." : problem.message);
      setBusy(false);
    }
  };

  return (
    <main className="interview-admin-login-page">
      <section className="interview-admin-login-card">
        <div className="interview-admin-login-brand">
          <img src={LOGO} alt="Gem Kids Academy" />
        </div>
        <h1 className="health-login-title">Gem AI health</h1>
        <p className="health-login-note">Sign in with your super admin login, the one you use on the exam site.</p>
        <form onSubmit={submit}>
          <label>
            Username
            <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required />
          </label>
          <label>
            Password
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
          </label>
          {error && <p className="interview-admin-login-error" role="alert">{error}</p>}
          <button type="submit" disabled={busy}>{busy ? "Signing in..." : "Sign in"}</button>
        </form>
      </section>
    </main>
  );
}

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

function EmailAlerts({ setting, onChange, busy }) {
  return (
    <section className="health-card health-email">
      <div>
        <h2>Email me about urgent problems</h2>
        <p className="health-muted">
          {setting.on
            ? `On. Emails go to ${setting.email}, once for each new "Act now" problem.`
            : "Off. When on, your admin account's email address gets one email for each new \"Act now\" problem."}
        </p>
      </div>
      <button type="button" className="health-secondary" disabled={busy} onClick={() => onChange(!setting.on)}>
        {setting.on ? "Turn off emails" : "Turn on emails"}
      </button>
    </section>
  );
}

function Report({ onEnd }) {
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("Loading...");

  const ask = useCallback((...request) => healthRequest(...request).then(
    (data) => {
      setReport(data);
      setError("");
      setBusy("");
      return data;
    },
    (problem) => {
      if (problem instanceof LoginEnded) onEnd(problem.message);
      else setError(problem instanceof TypeError ? "Couldn't reach the server. Please try again." : problem.message);
      setBusy("");
      return null;
    },
  ), [onEnd]);

  const checkNow = useCallback(() => {
    setBusy("Checking...");
    return ask("/check", { method: "POST" });
  }, [ask]);

  const setEmails = (on) => {
    setBusy("Saving...");
    ask("/email-alerts", { method: "PUT", body: JSON.stringify({ on }) });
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
      <header className="health-header">
        <div>
          <img src={LOGO} alt="Gem Kids Academy" />
          <h1>Gem AI health</h1>
          <button type="button" onClick={() => onEnd("")}>Sign out</button>
        </div>
      </header>
      <main>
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
        {summary && (
          <>
            <Alerts alerts={report.alerts.map((id) => checks.find((check) => check.id === id))} />
            {GROUPS.map((group) => (
              <Group key={group.id} group={group} history={report.history} checks={checks.filter((c) => c.group === group.id)} />
            ))}
            <EmailAlerts
              setting={report.email_alerts}
              busy={Boolean(busy)}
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
      </main>
    </div>
  );
}

function HealthDashboard() {
  const [signedIn, setSignedIn] = useState(hasHealthLogin);
  const [message, setMessage] = useState("");

  const end = useCallback((words) => {
    endHealthLogin();
    setMessage(words);
    setSignedIn(false);
  }, []);

  return signedIn ? <Report onEnd={end} /> : <SignIn message={message} onDone={() => setSignedIn(true)} />;
}

export default HealthDashboard;
