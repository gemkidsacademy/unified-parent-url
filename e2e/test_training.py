"""Teacher training: guides, quizzes, agreement, safety checks and editing.
All people here are made up."""
import os
from pathlib import Path

import pytest
from playwright.sync_api import expect

from test_portal import staff_log_in

# Set SCREENSHOTS to a folder to get pictures of the pages.
SCREENSHOTS = os.getenv("SCREENSHOTS")


def picture(page, name):
    if not SCREENSHOTS:
        return
    # The page scrolls inside the window, so the window is made as tall as the page.
    size = page.viewport_size
    tall = page.evaluate("""() => {
        const main = document.querySelector("main");
        return Math.ceil(Math.max(innerHeight + main.scrollHeight - main.clientHeight, document.body.scrollHeight));
    }""")
    page.set_viewport_size({"width": size["width"], "height": tall})
    page.screenshot(path=str(Path(SCREENSHOTS) / f"{name}.png"), animations="disabled")
    page.set_viewport_size(size)


@pytest.fixture
def staff(main, world):
    if not hasattr(main, "training"):
        pytest.skip("this backend has no teacher training yet")
    db = main.SessionLocal()
    for table in main.training.TrainingBase.metadata.sorted_tables:
        db.execute(table.delete())
    db.add(main.AdminUser(username="boss", password="boss-pw", full_name="Bo Boss", role="SUPER_ADMIN"))
    db.commit()
    db.close()


@pytest.fixture
def log_in(open_portal, staff):
    def start(username, phone=False):
        page = open_portal("/teachers" if username == "teacher" else "/admin")
        if phone:
            page.set_viewport_size({"width": 375, "height": 800})
        page.route("**/health-dashboard**", lambda route: route.abort())
        staff_log_in(page, username)
        return page
    return start


def open_training(log_in):
    page = log_in("boss")
    page.get_by_role("button", name="Teacher training").click()
    page.get_by_role("button", name="Open training to teachers").click()
    page.get_by_role("button", name="Yes, open it").click()
    expect(page.get_by_role("heading", name="Open to teachers since")).to_be_visible()
    return page


def answer_quiz(main, page, module, wrong=0):
    questions = {q["question"]: q for q in main.training.MODULES[module]["quiz"]}
    for number in range(len(questions)):
        expect(page.get_by_text(f"question {number + 1} of {len(questions)}")).to_be_visible()
        question = questions[page.get_by_role("heading", level=2).inner_text()]
        answer = question["wrong"][0] if number < wrong else question["right"]
        page.get_by_role("button", name=answer, exact=True).click()
        expect(page.get_by_text(question["why"])).to_be_visible()
        if number == 1 and wrong:
            picture(page, "quiz")
        page.get_by_role("button", name="Next question" if number + 1 < len(questions) else "See your result").click()


def fits(page):
    wide = page.evaluate("""() => [...document.querySelectorAll("html, body, .training, .tr-lesson *")]
        .filter((part) => part.scrollWidth > part.clientWidth + 1 && part.clientWidth).map((part) => part.className || part.tagName)""")
    assert not wide, f"wider than the screen: {wide}"


def test_a_teacher_goes_from_first_module_to_ready(log_in, main):
    page = log_in("teacher")
    expect(page.get_by_role("button", name="Gamified Quiz")).to_be_visible()
    expect(page.get_by_role("button", name="Training")).to_have_count(0)
    open_training(log_in)

    # The admin sees the course that goes with the teacher's class.
    admin = log_in("admin")
    admin.get_by_role("button", name="Teacher Training").click()
    admin.get_by_role("button", name="Set up Tom Teacher").click()
    setup = admin.get_by_role("dialog", name="Set up Tom Teacher")
    expect(setup.get_by_label("Selective High School")).to_be_checked()
    expect(setup.get_by_label("Selective Entry")).to_have_count(0)
    setup.get_by_label("Number").fill("WWC123")
    setup.get_by_role("button", name="Save").click()
    expect(setup.get_by_role("alert")).to_contain_text("type, number and expiry date")
    setup.get_by_label("Expiry date").fill("2040-01-31")
    picture(admin, "admin")
    setup.get_by_role("button", name="Save").click()
    expect(setup).to_have_count(0)
    expect(admin.get_by_text("Cleared until 31 January 2040")).to_be_visible()

    page.reload()
    page.get_by_role("button", name="Training (9 to do)").click()
    expect(page.get_by_role("button", name="Teacher agreement")).to_be_disabled()
    picture(page, "teacher")

    # Failing a quiz changes nothing.
    page.get_by_role("button", name="Continue: About Gem Kids Academy").click()
    page.get_by_role("button", name="Start the quiz").click()
    answer_quiz(main, page, "about", wrong=2)
    expect(page.get_by_role("heading", name="Not quite yet")).to_be_visible()
    picture(page, "not-yet")
    # The result shows what is left, and leads back to the list or straight to a module.
    expect(page.get_by_role("heading", name="0 of 9 modules done")).to_be_visible()
    left = page.get_by_role("region", name="0 of 9 modules done")
    expect(left.get_by_role("button")).to_have_count(9)
    page.get_by_role("button", name="Back to your training").click()
    expect(page.get_by_role("heading", name="Your training")).to_be_visible()
    page.get_by_role("button", name="Continue: About Gem Kids Academy").click()
    page.get_by_role("button", name="Start the quiz").click()
    page.get_by_role("button", name="← Your training").click()
    expect(page.get_by_role("heading", name="Your training")).to_be_visible()
    page.get_by_role("button", name="Continue: About Gem Kids Academy").click()
    page.get_by_role("button", name="Start the quiz").click()
    answer_quiz(main, page, "about", wrong=2)
    page.get_by_role("button", name="Read the guide").click()
    page.get_by_role("button", name="← Your training").click()
    expect(page.get_by_role("heading", name="0 of 9 modules done")).to_be_visible()

    titles = {m["title"]: m["id"] for m in main.training.MODULES.values()}
    for done in range(1, 10):
        following = page.get_by_role("button", name="Continue:")
        module = titles[following.inner_text().removeprefix("Continue: ")]
        following.click()
        if module in ("course-sel", "safety-nsw", "parents"):
            expect(page.get_by_role("button", name="Start the quiz")).to_be_visible()
            picture(page, f"guide-{module}")
        page.get_by_role("button", name="Start the quiz").click()
        answer_quiz(main, page, module)
        expect(page.get_by_role("heading", name="You passed")).to_be_visible()
        expect(page.get_by_role("button", name="Next: ")).to_have_count(1 if done < 9 else 0)
        # What was just passed is no longer in the list.
        left = page.get_by_role("region", name=f"{done} of 9 modules done")
        expect(left.get_by_role("button")).to_have_count(9 - done)
        if done == 1:
            picture(page, "passed")
            page.set_viewport_size({"width": 375, "height": 800})
            fits(page)
            picture(page, "phone-passed")
            page.set_viewport_size({"width": 1280, "height": 720})
        page.get_by_role("button", name="Back to your training").click()
        expect(page.get_by_role("heading", name=f"{done} of 9 modules done")).to_be_visible()

    page.get_by_role("button", name="Sign the agreement").click()
    sign = page.get_by_role("button", name="Sign", exact=True)
    for box in page.get_by_role("checkbox").all():
        expect(sign).to_be_disabled()
        box.check()
    page.get_by_label("Your full name").fill("Tom Teacher")
    sign.click()
    expect(page.get_by_role("heading", name="You are ready to teach")).to_be_visible()

    admin.reload()
    admin.get_by_role("button", name="Teacher Training").click()
    expect(admin.get_by_text("Ready to teach")).to_be_visible()


def bottom_can_be_seen(page, last):
    """Scrolls to the very end, as a person would, and checks nothing is cut off."""
    expect(last).to_be_visible()
    page.evaluate("""() => {
        for (const part of [document.querySelector("main"), document.body, document.documentElement]) {
            part.scrollTop = part.scrollHeight;
        }
    }""")
    expect(last).to_be_in_viewport(ratio=1)


@pytest.mark.parametrize("size", [(1366, 640), (1280, 500), (375, 700)])
def test_the_bottom_of_the_page_is_not_cut_off(log_in, size):
    open_training(log_in)
    page = log_in("teacher")
    page.set_viewport_size({"width": size[0], "height": size[1]})
    page.get_by_role("button", name="Training (8 to do)").click()
    bottom_can_be_seen(page, page.get_by_role("button", name="Teacher agreement"))
    page.get_by_role("button", name="About Gem Kids Academy").last.click()
    # The guide starts at its top, wherever the list was scrolled to.
    expect(page.get_by_role("heading", name="About Gem Kids Academy")).to_be_in_viewport()
    start = page.get_by_role("button", name="Start the quiz")
    bottom_can_be_seen(page, start)
    start.click()
    expect(page.get_by_role("heading", level=2)).to_be_in_viewport()
    bottom_can_be_seen(page, page.locator(".tr-option").last)
    page.locator(".tr-option").first.click()
    following = page.get_by_role("button", name="Next question")
    expect(following).to_be_focused()
    expect(following).to_be_in_viewport(ratio=1)
    picture(page, f"answered-{size[0]}")


def test_answers_do_not_flash_while_one_is_checked(log_in, main):
    open_training(log_in)
    page = log_in("teacher")
    page.get_by_role("button", name="Training (8 to do)").click()
    page.get_by_role("button", name="Continue: About").click()
    page.get_by_role("button", name="Start the quiz").click()
    waiting = []
    page.route("**/answer", waiting.append)
    options = page.locator(".tr-option")
    question = main.training.MODULES["about"]["quiz"][0]
    right = page.get_by_role("button", name=question["right"], exact=True)
    other = page.get_by_role("button", name=question["wrong"][0], exact=True)
    expect(options.first).to_be_visible()
    page.mouse.move(0, 0)
    before = other.evaluate("e => getComputedStyle(e).backgroundColor")
    right.click()
    expect(right).to_have_class("tr-option tr-picked")
    assert other.evaluate("e => getComputedStyle(e).backgroundColor") == before
    other.click(force=True)  # A second tap changes nothing.
    assert len(waiting) == 1
    waiting[0].continue_()
    expect(right).to_have_class("tr-option tr-right")
    assert len(waiting) == 1


def test_the_set_up_pop_up_closes_without_saving(log_in):
    page = log_in("admin")
    page.get_by_role("button", name="Teacher Training").click()
    opener = page.get_by_role("button", name="Set up Tom Teacher")
    pop_up = page.get_by_role("dialog", name="Set up Tom Teacher")
    for close in (lambda: page.keyboard.press("Escape"),
                  lambda: pop_up.get_by_role("button", name="Close").click(),
                  lambda: pop_up.get_by_role("button", name="Cancel").click()):
        opener.click()
        expect(pop_up).to_be_visible()
        expect(pop_up.get_by_label("Relief teacher only")).not_to_be_checked()
        pop_up.get_by_label("Relief teacher only").check()
        close()
        expect(pop_up).to_have_count(0)
        expect(opener).to_be_focused()


def test_one_teacher_tries_training_before_it_opens(log_in, main):
    if not hasattr(main.training.TrainingTeacher, "early"):
        pytest.skip("this backend can't show training to one teacher yet")
    admin = log_in("admin")
    admin.get_by_role("button", name="Teacher Training").click()
    admin.get_by_role("button", name="Set up Tom Teacher").click()
    pop_up = admin.get_by_role("dialog", name="Set up Tom Teacher")
    pop_up.get_by_label("Show this teacher the Training tab now").check()
    picture(admin, "popup")
    pop_up.get_by_role("button", name="Save").click()
    expect(pop_up).to_have_count(0)
    page = log_in("teacher")
    page.get_by_role("button", name="Training (9 to do)").click()
    expect(page.get_by_role("heading", name="Your training")).to_be_visible()


def test_training_fits_on_a_phone(log_in):
    open_training(log_in)
    page = log_in("teacher", phone=True)
    page.get_by_role("button", name="Training (8 to do)").click()
    expect(page.get_by_role("heading", name="Your training")).to_be_visible()
    fits(page)
    picture(page, "phone-teacher")
    for title in ("NSW", "Etiquette", "Start here"):
        page.get_by_role("button", name=title).last.click()
        expect(page.get_by_role("button", name="Start the quiz")).to_be_visible()
        fits(page)
        picture(page, f"phone-{title}")
        page.get_by_role("button", name="← Your training").click()
    admin = log_in("admin", phone=True)
    admin.get_by_role("button", name="Teacher Training").click()
    admin.get_by_role("button", name="Set up Tom Teacher").click()
    fits(admin)
    picture(admin, "phone-admin")


def test_head_office_changes_a_module(log_in, main):
    boss = open_training(log_in)
    picture(boss, "boss")
    boss.get_by_role("button", name="About Gem Kids Academy").click()
    boss.get_by_label("Heading").first.fill("Our story")
    boss.get_by_role("textbox", name="Words").first.fill("We help every child shine.\nSecond line.")
    boss.get_by_label("Question", exact=True).first.fill("What is our motto?")
    boss.get_by_role("group", name="Question 5").get_by_role("button", name="Remove this question").click()
    picture(boss, "edit")
    boss.get_by_role("button", name="Save module").click()
    expect(boss.get_by_text("\"About Gem Kids Academy\" is saved.")).to_be_visible()

    page = log_in("teacher")
    page.get_by_role("button", name="Training (8 to do)").click()
    page.get_by_role("button", name="Continue: About").click()
    expect(page.get_by_role("heading", name="Our story")).to_be_visible()
    expect(page.get_by_text("Second line.")).to_be_visible()
    expect(page.get_by_text("4 questions. All must be correct.")).to_be_visible()
    page.get_by_role("button", name="Start the quiz").click()
    expect(page.get_by_role("heading", name="What is our motto?")).to_be_visible()

    # The quiz changes while the teacher is taking it.
    main_db = main.SessionLocal()
    row = main_db.get(main.training.TrainingModule, "about")
    row.revision += 1
    main_db.commit()
    main_db.close()
    page.locator(".tr-option").first.click()
    expect(page.get_by_role("alert")).to_contain_text("just been updated")
    page.get_by_role("button", name="Start this quiz again").click()
    expect(page.get_by_role("button", name="Start the quiz")).to_be_visible()


def test_head_office_can_close_training_again(log_in):
    boss = open_training(log_in)
    boss.get_by_role("button", name="Close training").click()
    boss.get_by_role("button", name="Yes, close it").click()
    expect(boss.get_by_role("heading", name="Not open to teachers yet")).to_be_visible()
    page = log_in("teacher")
    expect(page.get_by_role("button", name="Gamified Quiz")).to_be_visible()
    expect(page.get_by_role("button", name="Training")).to_have_count(0)
