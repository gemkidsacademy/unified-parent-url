"""A student's family takes the weekly quiz, and staff look after it."""
from datetime import timedelta

import pytest
from playwright.sync_api import expect

from conftest import EMAIL_CODE
from test_portal import parent_logs_in, staff_log_in

QUESTIONS = [
    {"category": "Sums", "prompt": f"What is {n} + 100?",
     "options": [f"A) {n + 99}", f"B) {n + 100}", f"C) {n + 101}", f"D) {n}"],
     "answer": f"B) {n + 100}", "explanation": f"Add the hundred to {n}: {n} + 100 = {n + 100}."}
    for n in range(1, 6)
]


@pytest.fixture
def quiz(world, main):
    """This week's quiz for the class of Amy and Ben, which is today."""
    db = main.SessionLocal()
    today = main.center_today(db, "SYD").strftime("%A")
    db.query(main.Student).filter_by(center_code="SYD").update({"class_day": today})
    term = db.query(main.AcademicTerm).one()
    chosen = dict(
        center_code="SYD", term_id=term.id, term_name=term.term_name,
        category="selective", class_year="Year 5", class_day=today,
    )
    db.add(main.ClassConfiguration(**chosen))
    db.add(main.GeneratedGamifiedQuiz(
        **chosen, session=2, activity_type="Mini Quiz", topic="Sums",
        quiz_json={"quiz_title": "Hundreds", "instructions": "Add.", "questions": QUESTIONS},
    ))
    db.commit()
    db.close()
    return today


def test_the_quiz_shows_answers_and_reasons_only_at_the_end(open_portal, quiz):
    page = open_portal()
    replies = []
    parent_logs_in(page, "amy@example.com")
    with page.context.expect_page() as opened:
        page.get_by_role("button", name="Start Quiz").click()
    page = opened.value
    page.on("response", lambda r: "quiz" in r.url and r.request.method == "POST"
            and replies.append(r.text()))

    for n in range(1, 6):
        expect(page.locator(".message.bot", has_text=f"What is {n} + 100?")).to_be_visible()
        assert not any("Add the hundred" in text for text in replies)
        chosen = f"A) {n + 99}" if n == 2 else f"B) {n + 100}"
        page.get_by_role("button", name=chosen).click()

    expect(page.get_by_text("Quiz completed! Your score: 4/5")).to_be_visible()
    cards = page.locator(".review-card")
    expect(cards).to_have_count(5)
    expect(cards.nth(1)).to_contain_text("Incorrect")
    expect(cards.nth(1)).to_contain_text("B) 102")
    expect(cards.nth(1)).to_contain_text("Add the hundred to 2: 2 + 100 = 102.")

    page.reload()  # the review can be read again
    expect(page.get_by_text("Your score: 4/5")).to_be_visible()
    expect(cards.nth(4)).to_contain_text("5 + 100 = 105.")


def test_staff_can_correct_an_explanation(open_portal, quiz, main):
    page = open_portal("/admin")
    staff_log_in(page, "admin")
    page.get_by_role("button", name="Gamified Quiz").click()
    page.get_by_role("heading", name="Manage Quiz").click()
    page.get_by_label("Category").select_option("selective")
    page.get_by_label("Class Year").select_option("Year 5")
    page.get_by_label("Class Day").select_option(quiz)
    page.get_by_role("button", name="Load Quiz").click()
    expect(page.get_by_text("Explanation: Add the hundred to 1")).to_be_visible()

    page.get_by_role("button", name="Edit Quiz").click()
    page.get_by_label("Explanation").first.fill("One hundred and one more.")
    page.get_by_role("button", name="Save Changes").click()
    expect(page.get_by_text("Explanation: One hundred and one more.")).to_be_visible()

    db = main.SessionLocal()
    saved = db.query(main.GeneratedGamifiedQuiz).one().quiz_json["questions"]
    db.close()
    assert saved[0]["explanation"] == "One hundred and one more."
    assert saved[1:] == QUESTIONS[1:]


def test_a_quiz_made_early_opens_on_the_class_day(open_portal, quiz, main):
    if not hasattr(main, "quiz_dates"):
        pytest.skip("this backend makes quizzes on the class day only")
    db = main.SessionLocal()
    tomorrow = (main.center_today(db, "SYD") + timedelta(days=1)).strftime("%A")
    for table in (main.Student, main.GeneratedGamifiedQuiz):
        db.query(table).filter_by(center_code="SYD").update({"class_day": tomorrow})
    db.commit()
    db.close()
    page = open_portal()
    parent_logs_in(page, "amy@example.com")
    with page.context.expect_page() as opened:
        page.get_by_role("button", name="Start Quiz").click()
    expect(opened.value.get_by_text(f"This week's quiz opens on {tomorrow}")).to_be_visible()


def test_the_scheduler_shows_the_days_of_the_class_list(open_portal, quiz, main):
    """Nobody ticks class days: they are read from the class list."""
    if not hasattr(main, "quiz_class_days"):
        pytest.skip("this backend still has ticked days")
    page = open_portal("/admin")
    staff_log_in(page, "admin")
    page.get_by_role("button", name="Gamified Quiz").click()
    page.get_by_role("heading", name="Scheduler", exact=True).click()
    days = page.locator(".form-group", has_text="Class Days")
    expect(days.locator(".readonly-box")).to_have_text(quiz)
    expect(days.get_by_role("checkbox")).to_have_count(0)

    with page.expect_response("**/scheduler/configuration") as saved:
        page.get_by_role("button", name="Save Configuration").click()
    assert saved.value.status == 200
    db = main.SessionLocal()
    assert db.query(main.SchedulerConfiguration).filter_by(center_code="SYD").count() == 1
    db.close()


def test_a_guest_signs_up_and_takes_the_newest_quiz(open_portal, world, main):
    if not hasattr(main, "guest_quizzes"):
        pytest.skip("this backend only has guest quizzes on class days")
    db = main.SessionLocal()
    db.add(main.Center(center_code="MP001", center_name="MP", time_zone="Australia/Sydney"))
    term = main.AcademicTerm(
        center_code="MP001", term_name="Last term", is_active=False, number_of_weeks=2,
        start_date=main.center_today(db, "SYD") - timedelta(days=60),
        end_date=main.center_today(db, "SYD") - timedelta(days=46),
    )
    db.add(term)
    db.flush()
    db.add(main.GeneratedGamifiedQuiz(
        center_code="MP001", term_id=term.id, term_name=term.term_name,
        category="Foundational", class_year="Year 4", class_day="Monday", session=1,
        activity_type="Mini Quiz", topic="Sums",
        quiz_json={"quiz_title": "Hundreds", "instructions": "Add.", "questions": QUESTIONS},
    ))
    db.commit()

    page = open_portal("/guest")
    page.get_by_label("Full name").fill("Gia Guest")
    page.get_by_label("Email address").fill("Gia@Example.com")
    page.get_by_label("School year").select_option("Year 4")
    page.get_by_role("button", name="Email me a code").click()
    page.get_by_label("Code from the email").fill("999999")
    page.get_by_role("button", name="Start the quiz").click()
    expect(page.get_by_role("alert")).to_have_text("Invalid OTP")
    page.get_by_label("Code from the email").fill(EMAIL_CODE)
    page.get_by_role("button", name="Start the quiz").click()

    expect(page.get_by_text("Welcome, Dear Gia Guest!")).to_be_visible()
    for n in range(1, 6):
        page.get_by_role("button", name=f"B) {n + 100}").click()
    expect(page.get_by_text("Quiz completed! Your score: 5/5")).to_be_visible()
    expect(page.locator(".review-card").nth(4)).to_contain_text("5 + 100 = 105.")
    assert db.query(main.GuestUser).one().contact == "gia@example.com"
    db.close()


def test_a_guest_is_told_when_there_is_no_quiz(open_portal, world):
    page = open_portal("/guest")
    expect(page.get_by_text("There is no free quiz right now")).to_be_visible()
    expect(page.get_by_role("button", name="Email me a code")).to_have_count(0)
