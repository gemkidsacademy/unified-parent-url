"""The health dashboard, for super admins only."""
import json

import pytest


@pytest.fixture
def health(main, world, monkeypatch):
    """A super admin and made-up findings, so nothing outside is contacted."""
    dashboard = pytest.importorskip("health_dashboard")
    from service_health import CRITICAL, OK, finding

    db = main.SessionLocal()
    db.add(main.AdminUser(
        username="boss", password="boss-pw", full_name="Bo Boss", role="SUPER_ADMIN",
        email="boss@example.com",
    ))
    db.query(dashboard.HealthRun).delete()
    db.query(dashboard.HealthSettings).delete()
    db.commit()
    db.close()

    fine = finding(OK, "Fine.")
    report = {
        "models": [{"name": "gpt-old", "backup": False, "offered": True}],
        "openai": fine, "storage": fine, "software": {"python": "3.13.1"},
    }
    sources = {key: lambda: fine for key in main.health_monitor.sources}
    sources["main"] = sources["chatbot"] = lambda: report
    sources["sendgrid"] = lambda: finding(CRITICAL, "SendGrid refused the key.", "Make a new one.")
    monkeypatch.setattr(main.health_monitor, "sources", sources)
    monkeypatch.setattr(main.health_monitor, "fetch_dates", lambda: {"gpt-old": "2020-01-01"})


def sign_in(page, username, password):
    page.get_by_label("Username").fill(username)
    page.get_by_label("Password").fill(password)
    page.get_by_role("button", name="Sign in").click()


def test_super_admin_sees_problems_and_turns_on_emails(open_portal, health):
    page = open_portal("/admin/health")
    sign_in(page, "boss", "boss-pw")
    # Nothing was checked before, so opening the page runs the first check.
    page.get_by_role("heading", name="3 things need action now").wait_for()
    alerts = page.get_by_role("region", name="What needs attention")
    assert alerts.get_by_role("listitem").count() == 3
    assert "Make a new one." in alerts.inner_text()
    assert "OpenAI has switched this model off." in alerts.inner_text()

    page.get_by_role("button", name="Turn on emails").click()
    page.get_by_text("Emails go to boss@example.com").wait_for()
    page.reload()
    page.get_by_role("button", name="Turn off emails").wait_for()

    page.get_by_role("button", name="Sign out").click()
    page.get_by_label("Username").wait_for()


def test_centre_admin_is_refused_and_keeps_their_own_login(open_portal, health):
    page = open_portal("/admin")
    page.get_by_label("Username").fill("admin")
    page.get_by_label("Password").fill("admin-pw")
    page.get_by_role("button", name="Login").click()
    page.get_by_text("Admin workspace").wait_for()
    login = "localStorage.getItem('gemkids_access_token')"
    before = page.evaluate(login)
    assert before

    page.goto(page.url.split("/admin")[0] + "/admin/health")
    sign_in(page, "admin", "admin-pw")
    page.get_by_text("Only a super admin can open this page.").wait_for()
    sign_in(page, "boss", "boss-pw")
    page.get_by_role("heading", name="3 things need action now").wait_for()
    assert page.evaluate(login) == before
    assert json.loads(page.evaluate("localStorage.getItem('interviewAdminData')"))["username"] == "admin"
