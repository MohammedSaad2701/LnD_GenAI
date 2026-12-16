import React, { useEffect, useState } from "react";
import { api } from "./api.js";

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export function History({ profileId }) {
  const [reviews, setReviews] = useState(null);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    api(`/profiles/${profileId}/reviews`, { signal: controller.signal }).then(setReviews).catch(error => {
      if (error.name !== "AbortError") setError(error.message);
    });
    return () => controller.abort();
  }, [profileId, reload]);

  if (error) return (
    <div className="callout error" role="alert">
      <p>{error}</p>
      <button className="secondary" onClick={() => { setError(""); setReload(count => count + 1); }}>Retry</button>
    </div>
  );
  if (!reviews) return <p role="status">Loading feedback…</p>;
  if (!reviews.length) return (
    <section className="panel">
      <h2>No reviews yet</h2>
      <p>Evaluate an answer in Practice to save your feedback here.</p>
      <a className="button" href="#practice">Go to practice</a>
    </section>
  );

  return (
    <div className="review-list">
      {reviews.map(review => (
        <article key={review._id} className="panel review">
          <div className="review-heading">
            <h2>{review.question}</h2>
            <time dateTime={review.createdAt}>{dateFormat.format(new Date(review.createdAt))}</time>
          </div>
          <p className="muted">{review.rubric === "coding" ? "Coding interview" : "Conceptual interview"}</p>
          <details>
            <summary>Your answer</summary>
            <p className="plain-text">{review.answer}</p>
          </details>
          <h3>Feedback</h3>
          <p className="plain-text">{review.feedback}</p>
        </article>
      ))}
    </div>
  );
}
