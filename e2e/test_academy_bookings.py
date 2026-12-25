"""A centre admin turns the Academy Bookings export into class lists. All
people here are made up."""
import io

import pytest
from playwright.sync_api import expect

from test_portal import staff_log_in

SELECTIVE = "Year 5 Selective Tuesday 5:00 PM-8:00 PM"
UNCLEAR = "Year 6-Friday 3:30 pm-6:00 pm"
YEAR_12 = "Year 12 Maths Standard 2: Thursday 6:00 pm-8:00 pm"
HOMEWORK = "Homework - Saturday - 2:00 PM to 4:00 PM"


def export(*bookings):
    from openpyxl import Workbook

    book = Workbook()
    book.active.append(("Date", "Class", "Status", "Brand", "Student Name", "Parent Email",
                        "Parent Mobile", "Student Grade"))
    for cls, student, status in bookings:
        book.active.append(("02/09/2026", cls, status, "Gem Kids Academy", student,
                            f"{student.split()[0].lower()}@example.com", "0400 000 000", cls[:6]))
    out = io.BytesIO()
    book.save(out)
    return {"name": "enrolments.xlsx", "mimeType": "application/octet-stream", "buffer": out.getvalue()}


def open_upload(open_portal, main, folders=None):
    """The upload screen. folders is what the chatbot says is in Google Drive."""
    if not hasattr(main, "clear_academy_bookings"):
        pytest.skip("this backend can't read the export yet")
    page = open_portal("/admin")
    if folders is not None:
        page.route("**/booklet-folders", lambda route: route.fulfill(
            json={"folders": folders}, headers={"access-control-allow-origin": "*"}))
    staff_log_in(page, "admin")
    page.get_by_role("button", name="Gamified Quiz").click()
    page.get_by_role("heading", name="Class Configuration", exact=True).click()
    page.locator(".term-select").select_option(label="Term 1")
    page.get_by_role("button", name="Upload Export").click()
    return page


def test_the_admin_makes_class_lists_from_the_export(open_portal, world, main):
    page = open_upload(open_portal, main)

    file = page.get_by_label("Enrolments export")
    file.set_input_files(export(
        (SELECTIVE, "Amy Student", "Paid"), (SELECTIVE, "Cam Student", "Paid"),
        (UNCLEAR, "Ben Student", "Paid"), (UNCLEAR, "Dee Student", "Cancelled"),
        (HOMEWORK, "Eve Student", "Paid"),
    ))
    clear = page.get_by_role("listitem", name=SELECTIVE)
    expect(clear).to_contain_text("selective · Year 5 · Tuesday")
    expect(page.get_by_text("Left out (1)")).to_be_visible()
    save = page.get_by_role("button", name="Save class lists")
    expect(save).to_be_disabled()

    page.get_by_role("listitem", name=UNCLEAR).get_by_label("Program").select_option("selective")
    save.click()
    done = page.get_by_role("status")
    expect(done).to_contain_text("3 students in 2 weekly classes.")
    expect(done).to_contain_text("selective Year 5 Tuesday, selective Year 6 Friday")
    expect(done).to_contain_text("1 student could not be matched to a Gem AI login.")

    # Next time the answer is known, and who left is said before saving.
    file.set_input_files(export((SELECTIVE, "Amy Student", "Paid"), (UNCLEAR, "Ben Student", "Paid")))
    expect(page.get_by_role("listitem", name=UNCLEAR)).to_contain_text("selective · Year 6 · Friday")
    expect(page.get_by_text("1 of the 3 current enrolments")).to_be_visible()
    save.click()
    expect(done).to_contain_text("0 joined and 1 left")


def test_a_wrong_file_is_explained(open_portal, world, main):
    page = open_upload(open_portal, main)
    page.get_by_label("Enrolments export").set_input_files(
        {"name": "x.csv", "mimeType": "text/csv", "buffer": b"Name\nAmy\n"})
    expect(page.get_by_role("alert")).to_contain_text("doesn't look like the enrolments export")


def test_classes_without_a_booklet_folder_are_named(open_portal, world, main):
    page = open_upload(open_portal, main, [{"program": "Selective", "year": "Year 5", "terms": ["Term 1"]}])
    page.get_by_label("Enrolments export").set_input_files(export(
        (SELECTIVE, "Amy Student", "Paid"), (UNCLEAR, "Ben Student", "Paid"), (YEAR_12, "Cam Student", "Paid")))
    unclear = page.get_by_role("listitem", name=UNCLEAR)
    unclear.get_by_label("Program").select_option("selective")
    expect(unclear).to_contain_text("No booklet folder in Google Drive yet: selective > Year 6")
    expect(page.get_by_role("listitem", name=YEAR_12)).to_contain_text("No program · Year 12 · Thursday")
    expect(page.get_by_text("No booklet folder")).to_have_count(1)


def test_the_admin_can_clear_and_start_again(open_portal, world, main):
    page = open_upload(open_portal, main, [])
    contents = export((SELECTIVE, "Amy Student", "Paid"))
    file = page.get_by_label("Enrolments export")
    file.set_input_files(contents)
    page.get_by_role("button", name="Save class lists").click()
    # The login of Amy is for Saturday, and the class is on Tuesday.
    page.get_by_text("1 student login with another program, year or day").click()
    expect(page.get_by_text("login says selective Year 5 Saturday")).to_be_visible()

    page.get_by_text("Saved now: 1 class, 1 enrolment").click()
    page.get_by_role("button", name="Clear and start again").click()
    page.get_by_role("button", name="Keep them").click()
    page.get_by_role("button", name="Clear and start again").click()
    page.get_by_role("button", name="Yes, clear them").click()
    expect(page.get_by_text("Cleared 1 class and 1 enrolment.")).to_be_visible()
    expect(page.get_by_text("Saved now")).to_have_count(0)

    file.set_input_files(contents)
    page.get_by_role("button", name="Save class lists").click()
    expect(page.get_by_text("1 joined and 0 left")).to_be_visible()
