import { useState } from "react";
import { limits } from "../shared/limits.js";
import { exampleRubric, exampleSubmission } from "../shared/examples.js";

const emptyCriterion = () => ({ name: "", description: "" });
const blankRubric = { title: "", assignmentInstructions: "", criteria: [emptyCriterion()] };

export function RubricForm({ onSave, onCancel, busy }) {
  const [draft, setDraft] = useState(blankRubric);
  const update = (key, value) => setDraft(previous => ({ ...previous, [key]: value }));
  const updateCriterion = (index, key, value) => {
    update("criteria", draft.criteria.map((criterion, i) =>
      i === index ? { ...criterion, [key]: value } : criterion));
  };

  return (
    <form className="panel form-panel" onSubmit={event => { event.preventDefault(); onSave(draft); }}>
      <header className="section-header">
        <h2>New rubric</h2>
        <button type="button" disabled={busy} onClick={() => setDraft(exampleRubric)}>Load mock rubric</button>
      </header>
      <fieldset disabled={busy}>
        <label>Title<input value={draft.title} maxLength={limits.title} required
          onChange={event => update("title", event.target.value)} /></label>
        <label>Assignment instructions<textarea value={draft.assignmentInstructions} maxLength={limits.instructions}
          rows={4} required onChange={event => update("assignmentInstructions", event.target.value)} /></label>
        <h3>Criteria</h3>
        {draft.criteria.map((criterion, index) => (
          <div className="criterion" key={index}>
            <label>Criterion {index + 1} name<input value={criterion.name} maxLength={limits.criterionName} required
              onChange={event => updateCriterion(index, "name", event.target.value)} /></label>
            <label>Description<textarea value={criterion.description} maxLength={limits.criterionDescription} rows={2} required
              onChange={event => updateCriterion(index, "description", event.target.value)} /></label>
            {draft.criteria.length > 1 && <button type="button" onClick={() =>
              update("criteria", draft.criteria.filter((_, i) => index !== i))}>Remove criterion {index + 1}</button>}
          </div>
        ))}
        <button type="button" disabled={draft.criteria.length >= limits.criteria}
          onClick={() => update("criteria", [...draft.criteria, emptyCriterion()])}>Add criterion</button>
        <div className="actions">
          <button type="button" onClick={onCancel}>Cancel</button>
          <button className="primary" type="submit">{busy ? "Saving…" : "Save rubric"}</button>
        </div>
      </fieldset>
    </form>
  );
}

export function SubmissionForm({ rubrics, onSave, onCancel, busy }) {
  const [draft, setDraft] = useState({ rubricId: rubrics[0]?._id ?? "", projectName: "", summary: "", codeExcerpt: "" });
  const update = (key, value) => setDraft(previous => ({ ...previous, [key]: value }));

  return (
    <form className="panel form-panel" onSubmit={event => { event.preventDefault(); onSave(draft); }}>
      <header className="section-header">
        <h2>New submission</h2>
        <button type="button" disabled={busy} onClick={() =>
          setDraft(previous => ({ ...previous, ...exampleSubmission }))}>Load synthetic example</button>
      </header>
      <fieldset disabled={busy}>
        <label>Rubric<select value={draft.rubricId} required onChange={event => update("rubricId", event.target.value)}>
          {rubrics.map(rubric => <option key={rubric._id} value={rubric._id}>{rubric.title}</option>)}
        </select></label>
        <label>Project name<input value={draft.projectName} maxLength={limits.projectName} required
          onChange={event => update("projectName", event.target.value)} /></label>
        <label>Synthetic summary<textarea value={draft.summary} maxLength={limits.summary} rows={5} required
          onChange={event => update("summary", event.target.value)} /></label>
        <label>Selected code excerpt <span className="muted">(optional)</span>
          <textarea className="code-input" value={draft.codeExcerpt} maxLength={limits.codeExcerpt} rows={9}
            onChange={event => update("codeExcerpt", event.target.value)} /></label>
        <div className="actions">
          <button type="button" onClick={onCancel}>Cancel</button>
          <button className="primary" type="submit">{busy ? "Saving…" : "Save submission"}</button>
        </div>
      </fieldset>
    </form>
  );
}
