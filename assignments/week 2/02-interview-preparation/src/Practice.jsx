import React, { useState } from "react";
import { api } from "./api.js";

export function Practice({ profile }) {
  const [questionCount, setQuestionCount] = useState("5");
  const [practiceSet, setPracticeSet] = useState(null);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [rubric, setRubric] = useState("conceptual");
  const [review, setReview] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [questionError, setQuestionError] = useState("");
  const [reviewError, setReviewError] = useState("");

  const questions = practiceSet?.questionsText.split("\n").map(line => line.replace(/^\d+\.\s+/, "")) ?? [];

  async function generate(event) {
    event.preventDefault();
    setQuestionError("");
    setGenerating(true);
    try {
      setPracticeSet(await api("/practice/generate", {
        body: { profileId: profile._id, questionCount: Number(questionCount) },
      }));
    } catch (error) {
      setQuestionError(error.message);
    } finally {
      setGenerating(false);
    }
  }

  function pickQuestion(text) {
    if (text !== question) {
      setQuestion(text);
      setAnswer("");
      setReview(null);
      setReviewError("");
    }
    document.getElementById("candidate-answer")?.focus();
  }

  async function evaluate(event) {
    event.preventDefault();
    setReviewError("");
    setReviewing(true);
    try {
      setReview(await api("/practice/review", {
        body: { profileId: profile._id, question, answer, rubric },
      }));
    } catch (error) {
      setReviewError(error.message);
    } finally {
      setReviewing(false);
    }
  }

  return (
    <div className="practice-grid">
      <section className="panel">
        <h2>Question set</h2>
        <p className="muted">{profile.topics.join(" · ")}</p>
        <form className="generate-form" onSubmit={generate}>
          <label>Questions
            <input type="number" value={questionCount} onChange={event => setQuestionCount(event.target.value)}
              required min={1} max={10} step={1} />
          </label>
          <button className="button" disabled={generating}>{generating ? "Generating…" : "Generate questions"}</button>
        </form>
        {generating && <p role="status" className="muted">Preparing your question set…</p>}
        {questionError && <p className="error" role="alert">{questionError}</p>}
        {!!questions.length && (
          <ol className="question-list">
            {questions.map(text => (
              <li key={text}>
                <button className="question" type="button" aria-current={question === text ? "true" : undefined}
                  disabled={reviewing} onClick={() => pickQuestion(text)}>{text}</button>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="panel">
        <h2>Review an answer</h2>
        <form className="stack" onSubmit={evaluate}>
          <label>Question
            <textarea rows={2} maxLength={2000} value={question}
              onChange={event => setQuestion(event.target.value)} placeholder="Choose a practice question or enter your own." required />
          </label>
          <label>Your answer
            <textarea id="candidate-answer" rows={6} maxLength={12000} value={answer}
              onChange={event => setAnswer(event.target.value)} required />
          </label>
          <label>Evaluation rubric
            <select value={rubric} onChange={event => setRubric(event.target.value)}>
              <option value="conceptual">Conceptual interview</option>
              <option value="coding">Coding interview</option>
            </select>
          </label>
          {reviewError && <p className="error" role="alert">{reviewError}</p>}
          <button className="button" disabled={reviewing || !question.trim() || !answer.trim()}>
            {reviewing ? "Reviewing…" : "Evaluate and save"}
          </button>
          {reviewing && <p role="status" className="muted">Evaluating your answer…</p>}
        </form>
        {review && (
          <section className="feedback">
            <h3>Saved feedback</h3>
            <p className="plain-text">{review.feedback}</p>
            <a href="#history">View feedback history</a>
          </section>
        )}
      </section>
    </div>
  );
}
