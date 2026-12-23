# Browser tests

These open the portal in a real browser, against the real backend, and log in,
book and check things as made-up parents and staff would. Every test runs
twice: with the backend only counting requests that have no login
(`AUTH_MODE=log`) and with it refusing them (`AUTH_MODE=enforce`). In both,
a page that sends a request without its login fails the test.

They run on every pull request here and in `gamified_quiz_backend`. To run
them yourself you need PostgreSQL and a copy of `gamified_quiz_backend` next
to this folder (or set `BACKEND_DIR`):

    npm ci
    pip install -r ../gamified_quiz_backend/requirements.txt -r e2e/requirements.txt
    playwright install chromium
    TEST_DATABASE_URL=postgresql://postgres@localhost/test pytest e2e

`TEST_DATABASE_URL` must name a database that may be wiped, never a real one.
The tests send no emails.
