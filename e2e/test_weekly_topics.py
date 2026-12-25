"""Weekly topics: the Excel file, copying, reviewing and confirming. All data
here is made up."""
import io
from datetime import timedelta

import pytest
from playwright.sync_api import expect

from test_portal import staff_log_in


@pytest.fixture
def centres(main, world):
    """Sydney has a class without topics. Melbourne has one with two topics."""
    if not hasattr(main, "copy_weekly_topics"):
        pytest.skip("this backend has no weekly topics page yet")
    db = main.SessionLocal()
    today = main.center_today(db, "SYD")
    sydney = db.query(main.AcademicTerm).filter_by(center_code="SYD").one()
    db.add(main.Center(center_code="MEL", center_name="Melbourne", time_zone="Australia/Melbourne"))
    melbourne = main.AcademicTerm(
        center_code="MEL", term_name="Term 1", start_date=today, end_date=today + timedelta(days=60),
        number_of_weeks=9, is_active=True)
    db.add(melbourne)
    db.add(main.AdminUser(username="boss", password="boss-pw", full_name="Bo Boss", role="SUPER_ADMIN"))
    db.flush()
    for term, day in ((sydney, "Saturday"), (melbourne, "Tuesday")):
        db.add(main.ClassConfiguration(
            center_code=term.center_code, term_id=term.id, term_name="Term 1",
            category="selective", class_year="Year 5", class_day=day))
    for week, topic in ((1, "Fractions"), (2, "Angles")):
        db.add(main.SessionTopic(
            center_code="MEL", term_id=melbourne.id, term_name="Term 1", category="selective",
            class_year="Year 5", class_day="Tuesday", session=week, topic=topic))
    db.commit()
    db.close()


def fill_in(path, **cells):
    from openpyxl import load_workbook

    book = load_workbook(io.BytesIO(path.read_bytes()))
    for cell, value in cells.items():
        book.active[cell] = value
    out = io.BytesIO()
    book.save(out)
    return {"name": "Weekly topics.xlsx", "mimeType": "application/octet-stream", "buffer": out.getvalue()}


def open_topics(open_portal):
    page = open_portal("/admin")
    staff_log_in(page, "admin")
    page.get_by_role("button", name="Gamified Quiz").click()
    page.get_by_role("heading", name="Weekly Topics").click()
    return page


def test_the_admin_fills_in_the_file(open_portal, centres):
    page = open_topics(open_portal)
    with page.expect_download() as download:
        page.get_by_role("button", name="Download").click()
    file = fill_in(download.value.path(), E6="Ratios", G6="Area",
                   B7="Selective", C7="Year 5", D7="Friday", E7="Decimals")
    page.get_by_label("Weekly topics file").set_input_files(file)
    upload = page.get_by_role("region", name="Upload it")
    expect(upload.get_by_role("status")).to_contain_text("3 new topics, 0 changed topics.")
    expect(upload.get_by_role("status")).to_contain_text("Also added to the class list: selective Year 5 Friday.")
    review = page.get_by_role("region", name="Topics by class and week")
    expect(review).not_to_contain_text("Ratios")

    upload.get_by_role("button", name="Save 3 topics").click()
    expect(upload.get_by_role("status")).to_contain_text("Saved.")
    expect(review.get_by_role("button", name="selective Year 5 Saturday, week 3: Area")).to_be_visible()
    expect(review.get_by_role("button", name="selective Year 5 Friday, week 1: Decimals")).to_be_visible()
    # The admin has just checked them, so they are not asked again.
    expect(page.get_by_text("All topics of this term are confirmed.")).to_be_visible()


def test_a_mistake_in_the_file_is_explained(open_portal, centres):
    page = open_topics(open_portal)
    with page.expect_download() as download:
        page.get_by_role("button", name="Download").click()
    page.get_by_label("Weekly topics file").set_input_files(
        fill_in(download.value.path(), B7="Chess", C7="Year 5", E7="Openings"))
    expect(page.get_by_role("alert")).to_contain_text("Line 7: Chess Year 5 is not a program and year")
    expect(page.get_by_role("button", name="Save")).to_have_count(0)


def test_topics_are_copied_corrected_and_confirmed(open_portal, centres):
    page = open_topics(open_portal)
    copy = page.get_by_role("region", name="Copy from another centre")
    copy.get_by_role("combobox", name="Centre", exact=True).select_option("Melbourne")
    copy.get_by_role("button", name="Check").click()
    expect(copy.get_by_role("status")).to_contain_text("Term 1: 2 empty weeks filled.")
    copy.get_by_role("button", name="Copy 2 topics").click()
    expect(copy.get_by_role("status")).to_contain_text("Copied.")
    expect(page.get_by_text("2 topics to confirm.")).to_be_visible()

    page.get_by_role("button", name="selective Year 5 Saturday, week 1: Fractions").click()
    page.get_by_role("textbox", name="selective Year 5 Saturday, week 1").fill("Fractions and decimals")
    page.get_by_role("button", name="Save", exact=True).click()
    expect(page.get_by_text("1 topic to confirm.")).to_be_visible()
    page.get_by_role("button", name="Confirm all").click()
    expect(page.get_by_text("All topics of this term are confirmed.")).to_be_visible()
    expect(page.get_by_role("button", name="week 1: Fractions and decimals")).to_be_visible()


def test_the_main_admin_can_do_it_for_any_centre(open_portal, centres):
    page = open_portal("/admin")
    page.route("**/health/**", lambda route: route.abort())
    staff_log_in(page, "boss")
    page.get_by_role("button", name="Weekly topics").click()
    page.get_by_role("combobox", name="Centre", exact=True).select_option("Melbourne")
    expect(page.get_by_role("button", name="selective Year 5 Tuesday, week 2: Angles")).to_be_visible()
    page.get_by_role("button", name="Confirm all").click()
    expect(page.get_by_text("All topics of this term are confirmed.")).to_be_visible()
