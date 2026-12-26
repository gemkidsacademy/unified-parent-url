"""The main admin deletes a centre's bookings and interviews after testing. All data here is
made up."""
import pytest
from playwright.sync_api import expect

from test_portal import staff_log_in


@pytest.fixture
def bookings(main, world):
    """Sydney has two interview bookings and one homework answer."""
    if not hasattr(main, "clear_bookings"):
        pytest.skip("this backend cannot clear bookings yet")
    db = main.SessionLocal()
    db.add(main.AdminUser(username="boss", password="boss-pw", full_name="Bo Boss", role="SUPER_ADMIN"))
    event = db.query(main.ParentTeacherInterviewEvent).one()
    for number, student in enumerate(("Amy", "Ben"), start=1):
        db.add(main.ParentTeacherInterviewBooking(
            center_code="SYD", event_id=event.id, slot_id=number, teacher_id=1, student_id=student,
            parent_email=f"{student.lower()}@example.com"))
    db.add(main.HomeworkSupportStudentResponse(
        center_code="SYD", student_id="Amy", response="NOT_ATTENDING", parent_email="amy@example.com",
        homework_support_week_id=db.query(main.HomeworkSupportWeek).one().id))
    db.commit()

    def left():
        db.rollback()
        return (db.query(main.ParentTeacherInterviewBooking).count(),
                db.query(main.HomeworkSupportStudentResponse).count())

    yield left
    db.close()


def open_sydney(open_portal):
    page = open_portal("/admin")
    page.route("**/health/**", lambda route: route.abort())
    staff_log_in(page, "boss")
    page.get_by_role("button", name="Clear bookings").click()
    page.get_by_role("combobox", name="Centre", exact=True).select_option("Sydney")
    return page, page.locator("section").get_by_role("button", name="Clear bookings")


def test_the_main_admin_clears_bookings(open_portal, bookings):
    page, clear = open_sydney(open_portal)
    expect(clear).to_be_disabled()

    page.get_by_label("Interview bookings (2)").check()
    clear.click()
    expect(page.get_by_text("This deletes 2 interview bookings for Sydney")).to_be_visible()
    page.get_by_role("button", name="Keep them").click()
    assert bookings() == (2, 1)

    clear.click()
    page.get_by_role("button", name="Yes, delete them").click()
    expect(page.get_by_text("Deleted 2 interview bookings for Sydney.")).to_be_visible()
    expect(page.get_by_label("Interview bookings (0)")).to_be_disabled()
    assert bookings() == (0, 1)


def test_clearing_events_takes_their_hours_and_bookings_too(open_portal, main, bookings):
    page, clear = open_sydney(open_portal)
    page.get_by_label("Interview events (1)").check()
    for label in ("Teacher interview hours (1)", "Interview bookings (2)"):
        expect(page.get_by_label(label)).to_be_checked()
        expect(page.get_by_label(label)).to_be_disabled()
    clear.click()
    every = "1 interview event, 1 set of teacher interview hours and 2 interview bookings for Sydney"
    expect(page.get_by_text(f"This deletes {every}")).to_be_visible()
    page.get_by_role("button", name="Yes, delete them").click()
    expect(page.get_by_text(f"Deleted {every}.")).to_be_visible()
    assert bookings() == (0, 1)
    db = main.SessionLocal()
    assert db.query(main.ParentTeacherInterviewEvent).count() == 0
    assert db.query(main.ParentTeacherInterviewTeacherAvailability).count() == 0
    db.close()
