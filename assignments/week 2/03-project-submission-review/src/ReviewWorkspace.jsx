import { useState } from "react";
import { limits } from "../shared/limits.js";

const dates = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export function Status({ value }) {
  return <span className={`status status-${value}`}>{value}</span>;
}

function ReviewCard({ review, number, onApprove, busy }) {
  const [feedback, setFeedback] = useState(review.finalFeedback ?? review.draftFeedback);
  return (
    <article className="review-card">
      <header className="section-header">
        <div>
          <h3>Review {number}</h3>
          <time className="muted" dateTime={review.createdAt}>{dates.format(new Date(review.createdAt))}</time>
        </div>
        <Status value={review.status} />
      </header>
      {review.status === "approved" ? (
        <div className="approved-feedback">
          <h4>Instructor-approved feedback</h4>
          <p className="preserve">{review.finalFeedback}</p>
          <details>
            <summary>View original AI draft</summary>
            <p className="preserve">{review.draftFeedback}</p>
          </details>
        </div>
      ) : (
        <>
          <details className="draft-content" open>
            <summary>Original AI draft</summary>
            <p className="preserve">{review.draftFeedback}</p>
          </details>
          <form onSubmit={event => { event.preventDefault(); onApprove(review._id, feedback); }}>
            <label>Instructor feedback<textarea value={feedback} maxLength={limits.feedback}
              onChange={event => setFeedback(event.target.value)} disabled={Boolean(busy)} required rows={6} /></label>
            <div className="actions">
              <button className="primary" type="submit" disabled={Boolean(busy) || !feedback.trim()}>
                {busy === review._id ? "Approving…" : "Approve feedback"}
              </button>
            </div>
          </form>
        </>
      )}
    </article>
  );
}

export default function ReviewWorkspace({
  submission, rubric, reviews, reviewsLoading, reviewsError, reloadReviews, onGenerate, onApprove, busy,
}) {
  return (
    <div className="workspace">
      <section className="panel evidence">
        <header className="section-header">
          <div>
            <p className="eyebrow">Submission</p>
            <h2>{submission.projectName}</h2>
          </div>
          <Status value={submission.status} />
        </header>
        <details className="rubric-details">
          <summary>Rubric · {rubric?.title ?? "Unavailable"}</summary>
          {rubric && <>
            <p className="preserve">{rubric.assignmentInstructions}</p>
            <dl>
              {rubric.criteria.map(criterion => (
                <div key={criterion.name}><dt>{criterion.name}</dt><dd>{criterion.description}</dd></div>
              ))}
            </dl>
          </>}
        </details>
        <h3>Summary</h3>
        <p className="preserve">{submission.summary}</p>
        <h3>Code excerpt</h3>
        {submission.codeExcerpt.trim() ? <pre><code>{submission.codeExcerpt}</code></pre> :
          <p className="muted">No code excerpt supplied.</p>}
      </section>
      <section className="panel">
        <header className="section-header">
          <h2>Review history</h2>
          <button type="button" className="primary" disabled={Boolean(busy) || reviewsLoading || Boolean(reviewsError) || !rubric}
            onClick={onGenerate}>
            {busy === "generate" ? "Generating…" : reviews.length ? "Generate another draft" : "Generate AI draft"}
          </button>
        </header>
        {reviewsLoading && <p className="muted" role="status">Loading reviews…</p>}
        {reviewsError && <div className="actions">
          <p role="alert">{reviewsError}</p>
          <button type="button" onClick={reloadReviews}>Retry</button>
        </div>}
        {!reviewsLoading && !reviewsError && !reviews.length &&
          <p className="muted">Generate a draft from this submission and its rubric. You can edit the feedback before approval.</p>}
        <div className="review-list">
          {reviews.map((review, index) => <ReviewCard key={review._id} review={review}
            number={reviews.length - index} onApprove={onApprove} busy={busy} />)}
        </div>
      </section>
    </div>
  );
}
