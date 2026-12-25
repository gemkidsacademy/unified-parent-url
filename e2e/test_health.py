"""What super admins see on the portal: the health dashboard and a link to the
exam site."""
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

    sent = []
    monkeypatch.setattr(main.health_monitor, "send_email", lambda to, *_: sent.append(to))
    return sent


def log_in(page, username, password):
    page.get_by_label("Username").fill(username)
    page.get_by_label("Password").fill(password)
    page.get_by_role("button", name="Login").click()


@pytest.mark.parametrize("address", ["/admin", "/admin/health"])
def test_super_admin_sees_problems_and_turns_on_emails(open_portal, health, address):
    page = open_portal(address)
    log_in(page, "boss", "boss-pw")
    # Nothing was checked before, so opening the page runs the first check.
    page.get_by_role("heading", name="3 things need action now").wait_for()
    page.get_by_role("button", name="Open Exam Module").wait_for()
    alerts = page.get_by_role("region", name="What needs attention")
    assert alerts.get_by_role("listitem").count() == 3
    assert "Make a new one." in alerts.inner_text()
    assert "OpenAI has switched this model off." in alerts.inner_text()

    page.get_by_role("button", name="Turn on emails").click()
    page.get_by_text("Emails go to boss@example.com").wait_for()
    assert health == ["boss@example.com"]
    page.reload()
    page.get_by_role("button", name="Turn off emails").wait_for()

    page.get_by_role("button", name="Logout").click()
    page.get_by_label("Username").wait_for()
    assert page.evaluate("localStorage.getItem('gemkids_access_token')") is None


def test_link_to_uptimerobot_is_there_even_when_the_report_is_not(open_portal, health):
    page = open_portal("/admin")
    page.context.route("**/health-dashboard**", lambda route: route.abort())
    log_in(page, "boss", "boss-pw")
    page.get_by_text("Couldn't reach the server").wait_for()
    link = page.get_by_role("link", name="Open UptimeRobot")
    assert link.get_attribute("href") == "https://dashboard.uptimerobot.com/monitors"
    assert link.get_attribute("target") == "_blank"


def test_the_summary_has_room_on_a_phone(open_portal, health):
    page = open_portal("/admin")
    page.set_viewport_size({"width": 390, "height": 900})
    log_in(page, "boss", "boss-pw")
    title = page.get_by_role("heading", name="need action now")
    title.wait_for()
    button = page.get_by_role("button", name="Check now")
    assert button.bounding_box()["y"] > title.bounding_box()["y"] + title.bounding_box()["height"]


def test_admin_without_an_address_enters_one(open_portal, health, main, monkeypatch):
    db = main.SessionLocal()
    db.query(main.AdminUser).filter_by(username="boss").update({"email": None})
    db.commit()
    db.close()

    def refuse(*_):
        raise RuntimeError("SendGrid is down")

    page = open_portal("/admin")
    log_in(page, "boss", "boss-pw")
    card = page.get_by_role("region", name="Email me about urgent problems")
    card.get_by_label("Email address").fill("me@example.com")
    with monkeypatch.context() as patched:
        patched.setattr(main.health_monitor, "send_email", refuse)
        card.get_by_role("button", name="Turn on emails").click()
        card.get_by_role("alert").get_by_text("nothing was changed").wait_for()
    card.get_by_role("button", name="Turn on emails").click()
    card.get_by_text("Emails go to me@example.com").wait_for()
    assert health == ["me@example.com"]
    assert card.get_by_role("alert").count() == 0


def test_centre_admin_cannot_open_the_health_page(open_portal, health):
    page = open_portal("/admin/health")
    log_in(page, "admin", "admin-pw")
    page.get_by_text("cannot log in from this page").wait_for()
    page.goto(page.url.replace("/health", ""))
    log_in(page, "admin", "admin-pw")
    page.get_by_text("Admin workspace").wait_for()
    assert page.get_by_role("heading", name="need action now").count() == 0


def test_the_exam_site_gets_the_login_only_when_it_asks(open_portal, health):
    """The exam site is played here: the real one is another repository."""
    page = open_portal("/admin")
    log_in(page, "boss", "boss-pw")
    page.context.route("https://exam.gemkidsacademy.com.au/**", lambda route: route.fulfill(
        content_type="text/html",
        body="""<script>
          onmessage = (e) => { document.title = e.data.type + " " + e.data.token; };
          opener.postMessage({ type: "gemkids-exam-ready" }, "*");
        </script>""",
    ))
    with page.expect_popup() as opened:
        page.get_by_role("button", name="Open Exam Module").click()
    exam = opened.value
    exam.wait_for_function("document.title.startsWith('gemkids-staff-login')")
    token = page.evaluate("localStorage.getItem('gemkids_access_token')")
    assert exam.title() == f"gemkids-staff-login {token}"
    assert token not in exam.url
