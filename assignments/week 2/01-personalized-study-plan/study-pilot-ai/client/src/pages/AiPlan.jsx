import React, { useState } from "react";
import { api } from "../services/api.js";

export default function AiPlan({ goals, onSaved }) {
  const [goalId, setGoalId] = useState("");
  const goal = goals.find(item => item._id === goalId);

  return (
    <section className="panel">
      <h2>Create a plan with AI</h2>
      <label>
        Study goal
        <select value={goal?._id ?? ""} onChange={event => setGoalId(event.target.value)}>
          <option value="">Select a goal</option>
          {goals.map(item => <option key={item._id} value={item._id}>{item.subject}</option>)}
        </select>
      </label>
      {goal && <PlanDraft key={`${goal._id}:${goal.updatedAt}`} goal={goal} onSaved={onSaved} />}
    </section>
  );
}

function PlanDraft({ goal, onSaved }) {
  const [draft, setDraft] = useState(null);
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function preview() {
    setPending("Generating preview…");
    setError("");
    setNotice("");
    try {
      const result = await api("/plans/preview", "POST", { goalId: goal._id });
      setDraft({ ...result, confirmationKey: crypto.randomUUID() });
    } catch (error) {
      setError(error.message);
    } finally {
      setPending("");
    }
  }

  async function confirm() {
    setPending("Saving plan…");
    setError("");
    setNotice("");
    const { goalId, goalVersion, generatedPlan, confirmationKey } = draft;
    try {
      const saved = await api(
        "/plans/confirm", "POST", { goalId, goalVersion, generatedPlan },
        { "Idempotency-Key": confirmationKey },
      );
      onSaved({ ...saved, goalId: { _id: goalId, subject: goal.subject } });
      setDraft(null);
      setNotice("Plan saved.");
    } catch (error) {
      if (error.status === 409) setDraft(null);
      setError(error.message);
    } finally {
      setPending("");
    }
  }

  return (
    <>
      {error && <p role="alert" className="error">{error}</p>}
      {(pending || notice) && <p role="status">{pending || notice}</p>}
      {draft && (
        <>
          <p>{draft.days} {draft.days === 1 ? "day" : "days"} · {draft.availableHours} study hours</p>
          <label>
            Edit your draft
            <textarea
              rows={10}
              maxLength={50000}
              disabled={!!pending}
              value={draft.generatedPlan}
              onChange={event => setDraft({ ...draft, generatedPlan: event.target.value })}
            />
          </label>
        </>
      )}
      <div className="actions">
        <button type="button" className="secondary" disabled={!!pending} onClick={preview}>
          {draft ? "Regenerate preview" : "Preview plan"}
        </button>
        {draft && (
          <button type="button" disabled={!!pending || !draft.generatedPlan.trim()} onClick={confirm}>
            Confirm and save
          </button>
        )}
      </div>
    </>
  );
}
