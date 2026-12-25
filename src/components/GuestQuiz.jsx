import { useEffect, useState } from "react";
import { API_BASE_URL } from "../config/api";
import ChatbotGamifiedQuiz from "./ChatbotGamifiedQuiz";
import "./GuestQuiz.css";

// Guests take the Foundational quizzes.
const PROGRAM = "foundational";
const NOT_REACHED = "We could not reach Gem AI. Please try again.";

async function callBackend(path, body) {
  let response;
  let data;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, body && {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    data = await response.json();
  } catch {
    throw new Error(NOT_REACHED);
  }
  if (!response.ok) {
    const problem = new Error(typeof data.detail === "string" ? data.detail : NOT_REACHED);
    problem.status = response.status;
    throw problem;
  }
  return data;
}

// Sign-up by email code, then the newest free quiz for the child's year.
export default function GuestQuiz() {
  const [options, setOptions] = useState(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [year, setYear] = useState("");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [guest, setGuest] = useState(null);

  useEffect(() => {
    callBackend("/guest/login-options")
      .then((found) => setOptions(
        found.filter((option) => option.category.trim().toLowerCase() === PROGRAM)
      ))
      .catch((problem) => {
        // 404: the centre has no quizzes to offer.
        if (problem.status === 404) setOptions([]);
        else setError(problem.message);
      });
  }, []);

  if (guest) {
    return <ChatbotGamifiedQuiz guest={guest} />;
  }

  const contact = email.trim().toLowerCase();

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (codeSent) {
        const data = await callBackend("/guest/verify-otp", { contact, otp: code.trim() });
        setGuest(data.guest);
      } else {
        const option = options.find((item) => item.class_year === year);
        await callBackend("/guest/send-otp", {
          full_name: name.trim(),
          contact_method: "email",
          contact,
          category: option.category,
          class_year: option.class_year,
        });
        setCodeSent(true);
      }
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  };

  const changeDetails = () => {
    setCodeSent(false);
    setCode("");
    setError("");
  };

  return (
    <main className="guest-quiz-page">
      <img
        src="https://gemkidsacademy.com.au/wp-content/uploads/2024/10/cropped-logo-4-1.png"
        alt="Gem Kids Academy"
        className="guest-quiz-logo"
      />

      <section className="guest-quiz-card">
        <h1>{codeSent ? "Check your email" : "Free practice quiz"}</h1>

        {options?.length === 0 ? (
          <p>There is no free quiz right now. Please come back soon.</p>
        ) : (
          <>
            <p>
              {codeSent
                ? <>We sent a code to <strong>{contact}</strong>. It works for 5 minutes.</>
                : "Five questions for your child, with the answers explained at the end."}
            </p>

            <form onSubmit={handleSubmit}>
              {codeSent ? (
                <label>
                  Code from the email
                  <input
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                  />
                </label>
              ) : (
                <>
                  <label>
                    Full name
                    <input
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      autoComplete="name"
                      required
                    />
                  </label>
                  <label>
                    Email address
                    <input
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      autoComplete="email"
                      required
                    />
                  </label>
                  <label>
                    School year
                    <select
                      value={year}
                      onChange={(event) => setYear(event.target.value)}
                      disabled={!options}
                      required
                    >
                      <option value="">Choose a year</option>
                      {options?.map((option) => (
                        <option key={option.class_year}>{option.class_year}</option>
                      ))}
                    </select>
                  </label>
                </>
              )}

              <button type="submit" disabled={busy || !options}>
                {codeSent ? "Start the quiz" : "Email me a code"}
              </button>
              {codeSent && (
                <button type="button" className="guest-quiz-back" onClick={changeDetails}>
                  Change my details or get a new code
                </button>
              )}
            </form>
          </>
        )}

        {error && <p role="alert" className="guest-quiz-error">{error}</p>}
      </section>

      <p>Already with us? <a href="/">Log in to Gem AI</a></p>
    </main>
  );
}
