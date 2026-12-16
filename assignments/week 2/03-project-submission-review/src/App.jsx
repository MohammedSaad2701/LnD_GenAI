import { useEffect, useState } from "react";
import { request } from "./api.js";
import { RubricForm, SubmissionForm } from "./RecordForms.jsx";
import ReviewWorkspace, { Status } from "./ReviewWorkspace.jsx";

export default function App() {
  const [rubrics, setRubrics] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [selectedId, setSelectedId] = useState(() => new URLSearchParams(location.search).get("submission"));
  const [reviews, setReviews] = useState([]);
  const [reviewsFor, setReviewsFor] = useState(null);
  const [view, setView] = useState("workspace");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewsError, setReviewsError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [reviewAttempt, setReviewAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    setLoading(true);
    setLoadError("");
    Promise.all([request("/rubrics", options), request("/submissions", options)])
      .then(([savedRubrics, savedSubmissions]) => {
        if (controller.signal.aborted) return;
        setRubrics(savedRubrics);
        setSubmissions(savedSubmissions);
        setSelectedId(previous => savedSubmissions.some(item => item._id === previous)
          ? previous : savedSubmissions[0]?._id ?? null);
      })
      .catch(error => { if (!controller.signal.aborted) setLoadError(error.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [loadAttempt]);

  const selected = submissions.find(item => item._id === selectedId);
  const activeId = selected?._id;

  useEffect(() => {
    if (!activeId) return;
    const controller = new AbortController();
    const url = new URL(location.href);
    url.searchParams.set("submission", activeId);
    history.replaceState(null, "", url);
    setReviewsFor(activeId);
    setReviews([]);
    setReviewsError("");
    setReviewsLoading(true);
    request(`/submissions/${activeId}/reviews`, { signal: controller.signal })
      .then(items => { if (!controller.signal.aborted) setReviews(items); })
      .catch(error => { if (!controller.signal.aborted) setReviewsError(error.message); })
      .finally(() => { if (!controller.signal.aborted) setReviewsLoading(false); });
    return () => controller.abort();
  }, [activeId, reviewAttempt]);

  function navigate(next, submissionId = selectedId) {
    setView(next);
    setSelectedId(submissionId);
    setError("");
    setNotice("");
  }

  async function mutate(operation, action) {
    setBusy(operation);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy("");
    }
  }

  function saveRubric(data) {
    return mutate("rubric", async () => {
      const rubric = await request("/rubrics", { method: "POST", data });
      setRubrics(items => [rubric, ...items]);
      navigate("workspace");
      setNotice("Rubric saved.");
    });
  }

  function saveSubmission(data) {
    return mutate("submission", async () => {
      const submission = await request("/submissions", { method: "POST", data });
      setSubmissions(items => [submission, ...items]);
      navigate("workspace", submission._id);
      setNotice("Submission saved.");
    });
  }

  function generate() {
    return mutate("generate", async () => {
      const review = await request(`/submissions/${activeId}/reviews`, { method: "POST" });
      setReviews(items => [review, ...items]);
      setNotice("AI draft saved.");
    });
  }

  function approve(id, finalFeedback) {
    return mutate(id, async () => {
      const review = await request(`/reviews/${id}/approve`, { method: "PATCH", data: { finalFeedback } });
      setReviews(items => items.map(item => item._id === id ? review : item));
      setSubmissions(items => items.map(item => item._id === review.submissionId
        ? { ...item, status: "reviewed" } : item));
      setNotice("Feedback approved.");
    });
  }

  const unavailable = loading || Boolean(loadError) || Boolean(busy);
  return (
    <main className="dashboard">
      <header className="masthead">
        <div>
          <p className="eyebrow">Instructor dashboard</p>
          <h1>Project reviews</h1>
        </div>
        <div className="actions">
          <button type="button" disabled={unavailable} onClick={() => navigate("rubric")}>New rubric</button>
          <button className="primary" type="button" disabled={unavailable || !rubrics.length}
            onClick={() => navigate("submission")}>New submission</button>
        </div>
      </header>
      <div className="dashboard-grid">
        <aside className="panel queue" aria-label="Submission queue">
          <header className="section-header">
            <h2>Submissions</h2>
            <span className="queue-count" aria-label={`${submissions.length} submissions`}>{submissions.length}</span>
          </header>
          {loading && <p className="muted" role="status">Loading submissions…</p>}
          {!loading && !loadError && !submissions.length && <p className="muted">No submissions yet.</p>}
          <ul>
            {submissions.map(item => (
              <li key={item._id}>
                <button type="button" className="queue-item" disabled={Boolean(busy)}
                  aria-current={view === "workspace" && item._id === activeId ? "true" : undefined}
                  onClick={() => navigate("workspace", item._id)}>
                  <span>{item.projectName}</span><Status value={item.status} />
                </button>
              </li>
            ))}
          </ul>
        </aside>
        <div className="content">
          {loadError && <div className="panel">
            <p role="alert">{loadError}</p>
            <button type="button" onClick={() => setLoadAttempt(attempt => attempt + 1)}>Retry</button>
          </div>}
          {error && <p className="banner error" role="alert">{error}</p>}
          {notice && <p className="banner" role="status">{notice}</p>}
          {view === "rubric" && <RubricForm busy={Boolean(busy)} onSave={saveRubric} onCancel={() => navigate("workspace")} />}
          {view === "submission" && <SubmissionForm rubrics={rubrics} busy={Boolean(busy)}
            onSave={saveSubmission} onCancel={() => navigate("workspace")} />}
          {view === "workspace" && selected && <ReviewWorkspace key={activeId} submission={selected}
            rubric={rubrics.find(item => item._id === selected.rubricId)}
            reviews={reviewsFor === activeId ? reviews : []}
            reviewsLoading={reviewsFor !== activeId || reviewsLoading}
            reviewsError={reviewsFor === activeId ? reviewsError : ""}
            reloadReviews={() => setReviewAttempt(attempt => attempt + 1)}
            busy={busy} onGenerate={generate} onApprove={approve} />}
          {view === "workspace" && !selected && !loading && !loadError && (
            <section className="panel empty">
              <h2>{rubrics.length ? "Add a submission" : "Start with a rubric"}</h2>
              <p className="muted">{rubrics.length
                ? "Choose a saved rubric and enter synthetic evidence for review."
                : "Save assignment instructions and criteria, or load the mock rubric."}</p>
              <button type="button" className="primary" onClick={() => navigate(rubrics.length ? "submission" : "rubric")}>
                {rubrics.length ? "New submission" : "New rubric"}
              </button>
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
