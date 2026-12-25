"""Families and staff use the Gem AI portal in a real browser."""
import json

from playwright.sync_api import expect

from conftest import EMAIL_CODE


def parent_logs_in(page, email, code=EMAIL_CODE):
    page.get_by_label("Registered Email Address").fill(email)
    page.get_by_role("button", name="Generate OTP").click()
    page.get_by_placeholder("Enter OTP").fill(code)
    page.get_by_role("button", name="Login").click()


def staff_log_in(page, username, password=None):
    page.get_by_label("Username").fill(username)
    page.get_by_label("Password").fill(password or f"{username}-pw")
    page.get_by_role("button", name="Login").click()


def test_parent_login(open_portal):
    page = open_portal()
    parent_logs_in(page, "amy@example.com", code="999999")
    expect(page.get_by_role("alert")).to_have_text("Invalid OTP")

    page.get_by_placeholder("Enter OTP").fill(EMAIL_CODE)
    page.get_by_role("button", name="Login").click()
    expect(page.get_by_role("heading", name="Welcome back, Amy Student!")).to_be_visible()

    page.reload()  # still logged in
    expect(page.get_by_role("heading", name="Welcome back, Amy Student!")).to_be_visible()
    page.get_by_role("button", name="Logout").click()
    expect(page.get_by_label("Registered Email Address")).to_be_visible()


def test_unknown_email(open_portal):
    page = open_portal()
    page.get_by_label("Registered Email Address").fill("stranger@example.com")
    page.get_by_role("button", name="Generate OTP").click()
    expect(page.get_by_role("alert")).to_have_text("Email not registered")
    expect(page.get_by_placeholder("Enter OTP")).to_have_count(0)


def test_staff_logins_only_open_their_own_page(open_portal):
    page = open_portal("/admin")
    staff_log_in(page, "admin", "wrong")
    expect(page.get_by_role("alert")).to_contain_text("Invalid")
    staff_log_in(page, "teacher")
    expect(page.get_by_role("alert")).to_contain_text("cannot log in from this page")
    staff_log_in(page, "admin")
    expect(page.get_by_text("Admin: Ada Admin")).to_be_visible()
    expect(page.get_by_role("button", name="Social Media")).to_be_visible()
    expect(page.get_by_role("button", name="Open Chatbot")).to_have_count(0)

    page = open_portal("/teachers")
    staff_log_in(page, "admin")
    expect(page.get_by_role("alert")).to_contain_text("cannot log in from this page")
    staff_log_in(page, "teacher")
    expect(page.get_by_text("Teacher: Tom Teacher")).to_be_visible()
    expect(page.get_by_role("button", name="Social Media")).to_have_count(0)
    expect(page.get_by_role("button", name="Open Chatbot")).to_be_visible()


def test_admin_answers_booklet_requests(open_portal):
    # The chatbot's own backend isn't part of these tests, so it is played here.
    requests = [
        {"id": number, "teacher_name": "Tom Teacher", "booklet_name": f"Week {number}.pdf",
         "status": "pending", "requested_at": "2026-12-24T07:00:00Z",
         "decided_by": None, "expires_at": None}
        for number in (1, 2)
    ]
    answers = []

    def chatbot_backend(route):
        request = route.request
        headers = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*"}
        if request.method == "POST":
            approve = request.post_data_json["approve"]
            row = requests[int(request.url.split("/")[-2]) - 1]
            row.update(status="approved" if approve else "declined", decided_by="Ada Admin",
                       expires_at="2026-12-31T07:00:00Z" if approve else None)
            answers.append((row["id"], approve, "authorization" in request.headers))
        route.fulfill(
            status=200, headers=headers, content_type="application/json",
            body=json.dumps({"requests": requests}),
        )

    # The link in the email opens the requests right after the login.
    page = open_portal("/admin?open=booklet-requests")
    page.route("**/booklet-access-requests**", chatbot_backend)
    page.route("**/booklet-access-requests/**", chatbot_backend)
    staff_log_in(page, "admin")
    expect(page.get_by_role("button", name="Chatbot (2)")).to_be_visible()
    first, second = (page.get_by_role("row", name=f"Week {n}.pdf") for n in (1, 2))
    first.get_by_role("button", name="Approve").click()
    expect(first).to_contain_text("Approved by Ada Admin, until 31 Dec 2026")
    second.get_by_role("button", name="Decline").click()
    expect(second).to_contain_text("Declined by Ada Admin")
    assert answers == [(1, True, True), (2, False, True)]

    expect(page.get_by_role("button", name="Chatbot", exact=True)).to_be_visible()

    # Teachers can't reach the page.
    teacher = open_portal("/teachers?open=booklet-requests")
    staff_log_in(teacher, "teacher")
    expect(teacher.get_by_text("Teacher: Tom Teacher")).to_be_visible()
    expect(teacher.get_by_role("heading", name="Booklet Requests")).to_have_count(0)


def test_interview_booking(open_portal):
    page = open_portal()
    parent_logs_in(page, "amy@example.com")
    page.get_by_role("button", name="Book Interview").click()
    expect(page.get_by_role("heading", name="Term 1 interviews")).to_be_visible()
    page.get_by_role("button", name="9:00 AM").click()
    page.get_by_role("button", name="Confirm Interview").click()
    booked = page.locator(".booked-interview-card")
    expect(booked).to_contain_text("9:00 AM – 9:15 AM")
    expect(booked).to_contain_text("Tom Teacher")
    # No email is sent for a booking, so the page must not promise one.
    expect(page.get_by_text("email has been sent")).to_have_count(0)

    page.get_by_role("button", name="Change Interview Time").click()
    page.get_by_role("button", name="9:40 AM").click()
    page.get_by_role("button", name="Confirm Interview").click()
    page.get_by_role("button", name="Confirm Change").click()
    expect(booked).to_contain_text("9:40 AM – 9:55 AM")

    # Another family is not offered the taken time.
    other = open_portal()
    parent_logs_in(other, "ben@example.com")
    other.get_by_role("button", name="Book Interview").click()
    expect(other.locator(".time-slot")).to_have_count(2)
    expect(other.get_by_role("button", name="9:40 AM")).to_have_count(0)

    # Staff see the booking.
    for path, username in (("/admin", "admin"), ("/teachers", "teacher")):
        staff = open_portal(path)
        staff_log_in(staff, username)
        staff.get_by_role("button", name="Interview Bookings").click()
        expect(staff.get_by_role("row", name="Amy Student")).to_contain_text("9:40")
    assert open_portal.refused == []


def test_homework_booking(open_portal):
    page = open_portal()
    parent_logs_in(page, "amy@example.com")
    page.get_by_role("button", name="Book Session").click()
    expect(page.get_by_role("heading", name="Will Amy Student be attending")).to_be_visible()
    page.get_by_role("button", name="Yes, my child will attend").click()
    page.get_by_role("button", name="09:00 AM - 10:00 AM").click()
    page.get_by_role("button", name="Confirm Booking").click()
    expect(page.get_by_role("heading", name="Booking Confirmed")).to_be_visible()

    page.reload()
    page.get_by_role("button", name="Book Session").click()
    expect(page.locator(".existing-booking-details")).to_contain_text("09:00 AM - 10:00 AM")

    other = open_portal()
    parent_logs_in(other, "ben@example.com")
    other.get_by_role("button", name="Book Session").click()
    other.get_by_role("button", name="Yes, my child will attend").click()
    expect(other.get_by_role("button", name="09:00 AM - 10:00 AM")).to_be_disabled()
    expect(other.get_by_role("button", name="10:00 AM - 11:00 AM")).to_be_enabled()
    assert open_portal.refused == []


def test_homework_booking_after_bookings_close(open_portal, main):
    page = open_portal()
    parent_logs_in(page, "amy@example.com")
    page.get_by_role("button", name="Book Session").click()
    page.get_by_role("button", name="Yes, my child will attend").click()
    page.get_by_role("button", name="10:00 AM - 11:00 AM").click()
    page.get_by_role("button", name="Confirm Booking").click()
    expect(page.get_by_role("heading", name="Booking Confirmed")).to_be_visible()

    # The week started today, so bookings now closed at midnight.
    with main.SessionLocal() as db:
        db.query(main.HomeworkSupportBookingCutoff).update({
            "cutoff_day": main.center_today(db, "SYD").strftime("%A"),
            "cutoff_time": main.datetime_time(0, 0),
        })
        db.commit()
    page.reload()
    page.get_by_role("button", name="Book Session").click()
    expect(page.locator(".existing-booking-details")).to_contain_text("10:00 AM - 11:00 AM")
    assert open_portal.refused == []


def test_notification_reaches_parents(open_portal):
    staff = open_portal("/admin/notifications")
    staff_log_in(staff, "admin")
    staff.get_by_role("button", name="Create Notification").click()
    form = staff.get_by_role("dialog")
    form.get_by_label("Display mode").select_option("text")
    form.get_by_label("Notification title").fill("Holiday hours")
    form.get_by_label("Notification text").fill("Closed on Monday")
    form.get_by_label("Start date").fill("2020-01-01")
    form.get_by_label("End date").fill("2099-01-01")
    form.get_by_role("button", name="Save Notification").click()
    expect(staff.get_by_role("row", name="Holiday hours")).to_contain_text("Active")

    page = open_portal()
    parent_logs_in(page, "amy@example.com")
    popup = page.get_by_role("dialog")
    expect(popup).to_contain_text("Closed on Monday")
    popup.get_by_role("button", name="Got It").click()
    expect(popup).to_have_count(0)

    staff.get_by_role("button", name="Deactivate").click()
    expect(staff.get_by_role("button", name="Activate", exact=True)).to_be_visible()
    page = open_portal()
    parent_logs_in(page, "amy@example.com")
    expect(page.get_by_role("heading", name="Welcome back")).to_be_visible()
    page.wait_for_load_state("networkidle")
    expect(page.get_by_role("dialog")).to_have_count(0)
    assert open_portal.refused == []
