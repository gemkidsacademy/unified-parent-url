"""Starts the portal and the real backend on this machine, with an empty test
database and made-up people. See README.md in this folder."""
import json
import os
import socket
import subprocess
import sys
import threading
import time
from datetime import timedelta
from pathlib import Path
from unittest import mock
from urllib.request import urlopen

import pytest

PORTAL_DIR = Path(__file__).resolve().parent.parent
BACKEND_DIR = Path(
    os.getenv("BACKEND_DIR", PORTAL_DIR.parent / "gamified_quiz_backend")
).resolve()
# The portal is built to call this backend, which allows this portal address.
BACKEND_URL = "http://127.0.0.1:8000"
PORTAL_URL = "http://127.0.0.1:5173"
EMAIL_CODE = "123456"


def fake_service_account():
    from cryptography.hazmat.primitives import serialization
    from cryptography.hazmat.primitives.asymmetric import rsa

    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    return json.dumps({
        "type": "service_account", "project_id": "test", "private_key_id": "test",
        "private_key": key.private_bytes(
            serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8,
            serialization.NoEncryption(),
        ).decode(),
        "client_email": "test@test.iam.gserviceaccount.com", "client_id": "1",
        "token_uri": "https://oauth2.googleapis.com/token",
    })


def wait_for(url, seconds=30):
    deadline = time.time() + seconds
    while True:
        try:
            urlopen(url).close()
            return
        except OSError:
            if time.time() > deadline:
                raise
            time.sleep(0.2)


def require_free_port(port):
    with socket.socket() as probe:
        assert probe.connect_ex(("127.0.0.1", port)), f"port {port} is already in use"


@pytest.fixture(scope="session")
def main():
    """The backend's main.py, running on BACKEND_URL. It sends no emails and
    every login code is EMAIL_CODE."""
    database = os.getenv("TEST_DATABASE_URL")
    if not database:
        pytest.skip("TEST_DATABASE_URL is not set")
    require_free_port(8000)
    account = fake_service_account()
    os.environ.update({
        "DATABASE_URL": database,
        "AUTH_TOKEN_SECRET": "test-secret-please-change-0123456789abcdef",
        "AUTH_MODE": "log",
        "OPENAI_API_KEY": "test",
        "TWILIO_ACCOUNT_SID": "ACtest",
        "TWILIO_AUTH_TOKEN": "test",
        "GOOGLE_APPLICATION_CREDENTIALS_JSON": account,
        "NOTIFICATION_GOOGLE_APPLICATION_CREDENTIALS_JSON": account,
        "NOTIFICATION_BUCKET_NAME": "test",
        "GCP_SERVICE_ACCOUNT_JSON": account,
    })
    sys.path.insert(0, str(BACKEND_DIR))
    with mock.patch("apscheduler.schedulers.background.BackgroundScheduler.start"):
        import main as app_module
    app_module.Base.metadata.create_all(bind=app_module.engine)

    import uvicorn

    server = uvicorn.Server(uvicorn.Config(
        app_module.app, host="127.0.0.1", port=8000, log_level="warning",
    ))
    with mock.patch.object(app_module, "send_otp_email"), \
            mock.patch.object(app_module, "SendGridAPIClient"), \
            mock.patch.object(app_module, "generate_otp", return_value=int(EMAIL_CODE)):
        thread = threading.Thread(target=server.run, daemon=True)
        thread.start()
        wait_for(f"{BACKEND_URL}/auth/audit")
        yield app_module
        server.should_exit = True
        thread.join(10)


@pytest.fixture(scope="session")
def portal(tmp_path_factory):
    """The portal, built the way Vercel builds it."""
    require_free_port(5173)
    vite = [str(PORTAL_DIR / "node_modules" / ".bin" / "vite")]
    built = str(tmp_path_factory.mktemp("portal"))
    env = {**os.environ, "VITE_API_BASE_URL": BACKEND_URL}
    subprocess.run([*vite, "build", "--outDir", built], cwd=PORTAL_DIR, env=env, check=True)
    process = subprocess.Popen(
        [*vite, "preview", "--outDir", built, "--host", "127.0.0.1",
         "--port", "5173", "--strictPort"],
        cwd=PORTAL_DIR, env=env,
    )
    try:
        wait_for(PORTAL_URL)
        yield PORTAL_URL
    finally:
        process.terminate()
        process.wait()


@pytest.fixture(params=["log", "enforce"])
def login_check(request, main, monkeypatch):
    """Runs a test once with the backend only counting requests without a
    login, and once with it refusing them."""
    import auth

    monkeypatch.setenv("AUTH_MODE", request.param)
    auth._audit_counts.clear()
    getattr(auth, "_not_allowed_counts", {}).clear()
    return request.param


@pytest.fixture
def world(main):
    """A centre with an admin, a teacher and two students. This week has
    homework support, and there are interviews in a week."""
    db = main.SessionLocal()
    tables = ", ".join(f'"{t.name}"' for t in main.Base.metadata.sorted_tables)
    db.execute(main.text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))
    main.otp_store.clear()

    def add(record):
        db.add(record)
        db.flush()
        return record

    code = "SYD"
    add(main.Center(center_code=code, center_name="Sydney", time_zone="Australia/Sydney"))
    today = main.center_today(db, code)
    add(main.AdminUser(
        username="admin", password="admin-pw", full_name="Ada Admin",
        role="CENTER_ADMIN", center_code=code,
    ))
    teacher = add(main.CenterTeacher(
        username="teacher", password="teacher-pw", full_name="Tom Teacher", center_code=code,
    ))
    class_ = add(main.Class(center_code=code, class_name="selective"))
    year = add(main.ClassYearExamModule(
        center_code=code, class_name="selective", year_name="Year 5",
    ))
    for number, name in enumerate(("Amy", "Ben"), start=1):
        add(main.Student(
            id=str(number), student_id=name, password="x", name=f"{name} Student",
            parent_email=f"{name.lower()}@example.com", class_name="selective",
            class_day="Saturday", student_year="Year 5", center_code=code,
            center_name="Sydney",
        ))

    event = add(main.ParentTeacherInterviewEvent(
        center_code=code, name="Term 1 interviews", event_date=today + timedelta(days=7),
        location="Room 1",
    ))
    allocation = add(main.ParentTeacherInterviewTeacherAllocation(
        center_code=code, event_id=event.id, teacher_id=teacher.id, class_id=class_.id,
        class_year_id=year.id, class_day="Saturday",
    ))
    for student in ("Amy", "Ben"):
        add(main.ParentTeacherInterviewStudentAllocation(
            center_code=code, event_id=event.id, allocation_id=allocation.id,
            student_id=student,
        ))
    add(main.ParentTeacherInterviewTeacherAvailability(
        center_code=code, event_id=event.id, teacher_id=teacher.id, is_available=True,
        start_time=main.datetime_time(9, 0), end_time=main.datetime_time(10, 0),
        slot_duration_minutes=15, gap_minutes=5,
    ))

    # Week 2 of the term starts today and bookings close in 6 days.
    term = add(main.AcademicTerm(
        center_code=code, term_name="Term 1", start_date=today - timedelta(days=7),
        end_date=today + timedelta(days=60), number_of_weeks=9, is_active=True,
    ))
    add(main.SchedulerConfiguration(
        center_code=code, scheduler_enabled=False, run_time=main.datetime_time(18, 0),
        timezone="Australia/Sydney",
    ))
    add(main.HomeworkAutomationConfiguration(center_code=code))
    week = add(main.HomeworkSupportWeek(
        center_code=code, academic_term_id=term.id, week_number=2,
    ))
    for start in (9, 10):
        add(main.HomeworkSupportTimeSlot(
            center_code=code, homework_support_week_id=week.id, capacity=1,
            start_time=main.datetime_time(start, 0), end_time=main.datetime_time(start + 1, 0),
        ))
    add(main.HomeworkSupportBookingCutoff(
        center_code=code, academic_term_id=term.id,
        cutoff_day=(today + timedelta(days=6)).strftime("%A"),
        cutoff_time=main.datetime_time(17, 0),
    ))
    db.commit()
    db.close()


@pytest.fixture(scope="session")
def browser():
    from playwright.sync_api import sync_playwright

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=os.getenv("CHROMIUM_PATH") or None,
        )
        yield browser
        browser.close()


@pytest.fixture
def open_portal(browser, portal, main, world, login_check):
    """Opens portal pages, each for a different person on their own device.
    At the end no page may have sent a request without a login."""
    contexts, refused = [], []

    def open_page(path="/"):
        context = browser.new_context()
        contexts.append(context)
        # Nothing outside this machine is needed (the logo is on the website).
        context.route(
            lambda url: not url.startswith((PORTAL_URL, BACKEND_URL)),
            lambda route: route.abort(),
        )
        page = context.new_page()
        page.set_default_timeout(10_000)
        page.on("response", lambda response: response.status in (401, 403) and refused.append(
            f"{response.request.method} {response.url}"))
        page.goto(portal + path)
        return page

    open_page.refused = refused
    yield open_page
    for context in contexts:
        context.close()
    import auth

    report = auth.audit_report()
    assert report["tokenless_requests"] == []
    # Nor for anything its login may not open.
    assert report.get("not_allowed_requests", []) == []
