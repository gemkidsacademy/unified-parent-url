import { useState, useRef, useEffect } from "react";
import "./DemoChatbot.css";
import { API_BASE_URL } from "../config/api";

export default function ChatbotGamifiedQuiz({
    parentData,
    guest,
    onBack,
}) {
  const parentEmail = parentData?.email || "";
  const guestContact = guest?.contact || "";
  const [studentName, setStudentName] = useState(guest?.full_name || "");
  // Families and guests have the same quiz on their own backend addresses.
  const quizApi = `${API_BASE_URL}/${guestContact ? "guest" : "parent"}`;

  useEffect(() => {
    const loadParentContext = async () => {
      try {
        const response = await fetch(
          `${server}/chatbot/parent-context`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              email: parentEmail,
            }),
          }
        );

        const data = await response.json().catch(() => null);

        if (!response.ok) {
          throw new Error(data?.detail || "Unable to load student information.");
        }

        setStudentName(data?.student_name || "Student");
      } catch (error) {
        console.error("Unable to load parent context:", error);
        setStudentName("Student");
      }
    };

    if (parentEmail) {
      loadParentContext();
    }
  }, [parentEmail]);

    console.log(
      "[GAMIFIED DEBUG] ChatbotGamifiedQuiz mounted/rendered"
    );
    console.log(
      "[GAMIFIED DEBUG] parentData received:",
      parentData
    );
    console.log(
      "[GAMIFIED DEBUG] parent email:",
      parentEmail
    );
  // ------------------ State ------------------
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const server = API_BASE_URL;
    console.log(
      "[GAMIFIED DEBUG] Quiz backend server:",
      server
    );
  const [isLoadingQuiz, setIsLoadingQuiz] = useState(true);
  const [isWaiting, setIsWaiting] = useState(false);
  const hasFetchedQuizRef = useRef(false);
  const [quiz, setQuiz] = useState(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const chatEndRef = useRef(null);
  const [studentAnswers, setStudentAnswers] = useState({});
  const [quizCompleted, setQuizCompleted] = useState(false);
  const [reviewData, setReviewData] = useState([]);
  const [finalScore, setFinalScore] = useState(null);
  
  

  // ------------------ Auto-scroll ------------------
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isWaiting]);

  

  // ------------------ Fetch Quiz ------------------
  useEffect(() => {
    console.log(
      "[GAMIFIED DEBUG] Quiz useEffect started"
    );
      if (!studentName) return;

    console.log(
      "[GAMIFIED DEBUG] Quiz parentEmail:",
      parentEmail
    );
    console.log(
      "[GAMIFIED DEBUG] Quiz server:",
      server
    );

    if (hasFetchedQuizRef.current) return;

    hasFetchedQuizRef.current = true;

    const fetchQuiz = async () => {

        // -----------------------------------------
        // Show welcome card immediately
        // -----------------------------------------

        setMessages([
            {
                sender: "bot",
                type: "welcome",
                welcomeText: `Welcome, Dear ${studentName || "Student"}!`,
                quote: null,
                author: "",
                footer: "Preparing today's quote and quiz...",
            },
        ]);

        setIsLoadingQuiz(true);

        try {

            // -----------------------------------------
            // Decide endpoints
            // -----------------------------------------

            const quoteEndpoint =
              `${quizApi}/gamified-welcome-quote`;

            const quizEndpoint =
              `${quizApi}/current-gamified-quiz`;

            const quotePayload = guest
              ? { contact: guestContact }
              : { parent_email: parentEmail };

            const quizPayload = guest
              ? {
                  contact: guestContact,
                  category: guest.category,
                  class_year: guest.class_year,
                }
              : { parent_email: parentEmail };

            console.log("=================================");
            console.log("FETCHING QUIZ");
            console.log("=================================");
            console.log("Quote Endpoint :", quoteEndpoint);
            console.log("Quiz Endpoint  :", quizEndpoint);
            console.log("Quiz Payload   :", quizPayload);

            // -----------------------------------------
            // Fire both requests
            // -----------------------------------------

            console.log(
              "[GAMIFIED DEBUG] Calling welcome quote endpoint:",
              quoteEndpoint
            );
            console.log(
              "[GAMIFIED DEBUG] Welcome quote payload:",
              quotePayload
            );

            const quotePromise = fetch(
                quoteEndpoint,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify(quotePayload),
                }
            );

                console.log(
                  "[GAMIFIED DEBUG] Calling current quiz endpoint:",
                  quizEndpoint
                );
                console.log(
                  "[GAMIFIED DEBUG] Current quiz payload:",
                  quizPayload
                );

            const quizPromise = fetch(
                quizEndpoint,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify(quizPayload),
                }
            );

            // -----------------------------------------
            // Quote
            // -----------------------------------------

            const quoteResponse = await quotePromise;

            console.log(
              "[GAMIFIED DEBUG] Welcome quote response:",
              {
                status: quoteResponse.status,
                ok: quoteResponse.ok,
                url: quoteResponse.url,
              }
            );

            console.log(
                "Quote Response Status:",
                quoteResponse.status
            );

            if (quoteResponse.ok) {

                const quoteData =
                    await quoteResponse.json();

                console.log(
                    "Quote Response:",
                    quoteData
                );

                setMessages((prev) =>
                    prev.map((msg) =>
                        msg.type === "welcome"
                            ? {
                                  ...msg,
                                  quote: quoteData.quote,
                                  author: quoteData.author,
                                  footer:
                                      "Let's begin your weekly quiz.",
                              }
                            : msg
                    )
                );

            }

            // -----------------------------------------
            // Quiz
            // -----------------------------------------

            const quizResponse = await quizPromise;

            console.log(
              "[GAMIFIED DEBUG] Current quiz response:",
              {
                status: quizResponse.status,
                ok: quizResponse.ok,
                url: quizResponse.url,
              }
            );

            console.log(
                "Quiz Response Status:",
                quizResponse.status
            );

            const data =
                await quizResponse.json();

            console.log(
                "Quiz Response:",
                data
            );

            if (!quizResponse.ok) {

                throw new Error(
                    data.detail || "Failed to fetch quiz"
                );

            }

            setIsLoadingQuiz(false);

            // -----------------------------------------
            // Already attempted
            // -----------------------------------------

            if (data.already_attempted) {

                console.log(
                    "Quiz already attempted."
                );

                setMessages((prev) => {

                    const alreadyExists = prev.some(

                        (msg) =>
                            msg.sender === "bot" &&
                            msg.text === data.message

                    );

                    if (alreadyExists) return prev;

                    return [

                        ...prev,

                        {
                            sender: "bot",
                            text: `${data.message} Your score: ${data.current_score}/${data.total_questions}`,
                        },

                    ];

                });

                setQuizCompleted(true);

                setFinalScore(data.current_score);

                setReviewData(data.review || []);

                setCurrentQuestionIndex(null);

                return;

            }

            // -----------------------------------------
            // Save quiz
            // -----------------------------------------

            console.log(
                "Quiz loaded successfully."
            );

            setQuiz(data);

            // -----------------------------------------
            // Show first question
            // -----------------------------------------

            if (
                data.questions &&
                data.questions.length > 0
            ) {

                console.log(
                    "First Question:",
                    data.questions[0]
                );

                setMessages((prev) => [

                    ...prev,

                    {

                        sender: "bot",

                        text: data.questions[0].prompt,

                    },

                ]);

            }

        }
        catch (err) {

            console.error(
              "[GAMIFIED DEBUG] Quiz loading error:",
                err
            );

            setIsLoadingQuiz(false);

            setMessages((prev) => [

                ...prev,

                {

                    sender: "bot",

                    // A quiz made early for the teacher opens on the class day.
                    text: err.message?.includes("quiz opens on")
                        ? err.message
                        : "Sorry, no quiz available right now.",

                },

            ]);

        }

    };

    fetchQuiz();

}, [parentEmail, server, studentName, guest, guestContact, quizApi]);
  // ------------------ Helpers ------------------
  const parseBoldText = (text) => {
    const regex = /\*\*(.+?)\*\*/g;
    const parts = [];
    let lastIndex = 0;
    let match;

    while ((match = regex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        parts.push(<span key={lastIndex}>{text.slice(lastIndex, match.index)}</span>);
      }
      parts.push(<strong key={match.index}>{match[1]}</strong>);
      lastIndex = match.index + match[0].length;
    }

    if (lastIndex < text.length) {
      parts.push(<span key={lastIndex}>{text.slice(lastIndex)}</span>);
    }

    return parts;
  };

  const formatMessageWithLinks = (text) => {
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    return text.replace(
      urlRegex,
      (url) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`
    );
  };

  const handleAnswerSelection = async (selectedOption) => {
    // Optionally show the selected answer in chat input
    setInput(selectedOption);
    
    // Reuse your existing handleSubmit logic
    await handleSubmit({ preventDefault: () => {} }, selectedOption);
    };

  // ------------------ Handle answer submission ------------------
  const handleSubmit = async (e, selectedOption = null) => {
  // Prevent default form submission if event exists
  if (e) e.preventDefault();
  console.log("Submitting question:", currentQuestionIndex);

  // Determine the answer: either from input or selected option
  const studentAnswer = selectedOption || input.trim();

  // If no answer or quiz not loaded, do nothing
  if (!studentAnswer || !quiz) return;

  

  // Clear input and show waiting state
  setInput("");
  setIsWaiting(true);

  try {
    const payload = {
      ...(guest ? { contact: guestContact } : { parent_email: parentEmail }),
      question_index: Number(currentQuestionIndex),
      selected_option: studentAnswer,
    };

    console.log("Submitting payload:", payload);

    const submitEndpoint =
      `${quizApi}/submit-quiz-answer`;

    console.log(
      "[GAMIFIED DEBUG] Submitting quiz answer"
    );
    console.log(
      "[GAMIFIED DEBUG] Submit endpoint:",
      submitEndpoint
    );
    console.log(
      "[GAMIFIED DEBUG] Submit payload:",
      payload
    );

    const response = await fetch(submitEndpoint, {

        method: "POST",

        headers: {

            "Content-Type": "application/json",

        },

        body: JSON.stringify(payload),

    });

    console.log(
      "[GAMIFIED DEBUG] Submit response:",
      {
        status: response.status,
        ok: response.ok,
        url: response.url,
      }
    );

    if (!response.ok) throw new Error(`Backend error: ${response.status}`);
    const data = await response.json();

    // Show user's answer in chat
    setMessages((prev) => [...prev, { sender: "user", text: studentAnswer }]);

    // Move to next question or finish quiz
        if (data.completed) {
          setMessages((prev) => [
            ...prev,
            {
              sender: "bot",
              text: `Quiz completed! Your score: ${data.current_score}/${data.total_questions}`,
            },
          ]);

          setQuizCompleted(true);
          setFinalScore(data.current_score);
          setReviewData(data.review || []);
          setCurrentQuestionIndex(null);
          return;
        }

        const nextIndex = currentQuestionIndex + 1;

        if (quiz?.questions?.[nextIndex]) {
          setMessages((prev) => [
            ...prev,
            { sender: "bot", text: quiz.questions[nextIndex].prompt },
          ]);
          setCurrentQuestionIndex(nextIndex);
        }
  } catch (err) {
    console.error(
      "[GAMIFIED DEBUG] Quiz answer submission error:",
      err
    );
    setMessages((prev) => [
      ...prev,
      { sender: "bot", text: "Sorry, there was a problem recording your answer." },
    ]);
  } finally {
    setIsWaiting(false);
  }
};

  // ------------------ Render ------------------
  return (
    <div className="chat-container">
      <div className="chat-box">
        <div className="chat-header">GEM AI Quiz</div>

        <div className="chat-messages">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`message ${msg.sender} ${
                msg.type === "welcome" ? "welcome-message" : ""
              }`}
            >
              {msg.sender === "bot" ? (
                <>
                  {msg.type === "welcome" ? (
                    <div className="welcome-card">
                      <div className="welcome-title">{msg.welcomeText}</div>

                      {msg.quote ? (
                        <>
                          <div className="quote-label">QUOTE OF THE DAY (new)</div>

                          <div className="quote-text">“{msg.quote}”</div>

                          <div className="quote-author">— {msg.author}</div>
                        </>
                      ) : (
                        <div
                          style={{
                            margin: "18px 0",
                            color: "#777",
                            fontStyle: "italic",
                          }}
                        >
                          Loading today's inspirational quote...
                        </div>
                      )}

                      <div className="welcome-footer">{msg.footer}</div>
                    </div>
                  ) : (
                    <>
                      {msg.name && <div className="bot-label">{parseBoldText(msg.name)}</div>}
                      <div
                        style={{ whiteSpace: "pre-line" }}
                        dangerouslySetInnerHTML={{ __html: formatMessageWithLinks(msg.text) }}
                      />
                    </>
                  )}

                  {Array.isArray(msg.links) && msg.links.length > 0 && (
                    <div className="pdf-links">
                      <a
                        href={msg.links[0]}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="pdf-link"
                      >
                        Open PDF
                      </a>
                    </div>
                  )}
                </>
              ) : (
                <div>{msg.text}</div>
              )}
            </div>
          ))}
          {isLoadingQuiz && (
            <div className="message bot waiting">
              <div className="spinner"></div>
              <span>Preparing today's quiz...</span>
            </div>
          )}

          {isWaiting && (
            <div className="message bot waiting">
              <div className="spinner"></div>
              <span>Waiting for response...</span>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* ------------------ Class Selection & Input ------------------ */}
        {/* ------------------ Class Selection & Input ------------------ */}
        {/* ------------------ Class Selection & Quiz Input ------------------ */}
        <form
            onSubmit={handleSubmit}
            className="chat-input"
            style={{ display: "flex", flexDirection: "column", gap: "8px" }}
        >

            
        {/* Class selection before starting the quiz */}
        <>
            {currentQuestionIndex === null && (
                <div style={{ color: "red", marginBottom: "4px" }}>
                Quiz completed – input disabled
                </div>
            )}

            {currentQuestionIndex !== null &&
            quiz?.questions?.[currentQuestionIndex]?.options ? (

              <div
                  style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                  }}
              >

                  {quiz.questions[currentQuestionIndex].options.map((opt, idx) => (

                      <button
                          key={idx}
                          type="button"
                          onClick={() => handleAnswerSelection(opt)}
                          disabled={isWaiting}
                      >
                          {opt}
                      </button>

                  ))}

              </div>

          ) : (

              <div
                  style={{
                      display: "flex",
                      gap: "8px",
                      alignItems: "center",
                  }}
              >

                  <input
                      type="text"
                      placeholder="Type your answer..."
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      disabled
                  />

              </div>

          )
            }
            </>

        </form>
            {quizCompleted && reviewData.length > 0 && (
              <div
                className="quiz-review"
                style={{
                  height: "100vh",
                  maxHeight: "100vh",
                  overflowY: "scroll",
                  overflowX: "hidden",
                  boxSizing: "border-box",
                  scrollbarWidth: "auto",
                  scrollbarColor: "#666 #e5e7eb",
                }}
              >
                <div className="review-header">
                  <h3>Quiz Review</h3>
                  <div className="review-score">
                    Score: <strong>{finalScore}/{reviewData.length || 0}</strong>
                  </div>
                </div>

                <div className="review-list">
                  {reviewData.map((item, idx) => (
                    <div
                      key={idx}
                      className={`review-card ${item.is_correct ? "correct" : "wrong"}`}
                    >
                      <div className="review-card-header">
                        <span className="review-question-number">
                          Question {item.question_number}
                        </span>

                        <span
                          className={`review-result ${
                            item.is_correct ? "correct-text" : "wrong-text"
                          }`}
                        >
                          {item.is_correct ? "✔ Correct" : "✘ Incorrect"}
                        </span>
                      </div>

                      <div className="review-question">
                        {item.prompt}
                      </div>

                      <div className="review-answer">
                        <span className="review-answer-label">Your answer</span>
                        <span className="review-answer-value">
                          {item.selected_option || "No answer"}
                        </span>
                      </div>

                      <div className="review-answer">
                        <span className="review-answer-label">Correct answer</span>
                        <span className="review-answer-value">
                          {item.correct_answer}
                        </span>
                      </div>

                      {item.explanation && (
                        <div className="review-answer">
                          <span className="review-answer-label">Why</span>
                          <span className="review-answer-value">
                            {item.explanation}
                          </span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}


      </div>
    </div>
  );
}













