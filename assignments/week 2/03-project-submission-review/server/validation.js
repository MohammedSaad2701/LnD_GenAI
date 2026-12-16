import mongoose from "mongoose";
import { limits } from "../shared/limits.js";

export class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function object(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new RequestError(400, "Expected a JSON object.");
  }
  return value;
}

export function text(value, label, limit, optional = false) {
  if (optional && value === undefined) return "";
  if (typeof value !== "string" || (!optional && !value.trim()) || value.length > limit) {
    const range = optional ? `at most ${limit}` : `1–${limit}`;
    throw new RequestError(400, `${label} must be text with ${range} characters.`);
  }
  return optional ? value : value.trim();
}

export function id(value, label) {
  if (typeof value !== "string" || !mongoose.isObjectIdOrHexString(value)) {
    throw new RequestError(400, `${label} must be a valid ID.`);
  }
  return value;
}

export function rubricInput(body) {
  const { title, assignmentInstructions, criteria } = object(body);
  if (!Array.isArray(criteria) || criteria.length < 1 || criteria.length > limits.criteria) {
    throw new RequestError(400, `Provide 1–${limits.criteria} criteria.`);
  }
  const names = new Set();
  const entries = criteria.map((criterion, index) => {
    const item = object(criterion);
    const name = text(item.name, `Criterion ${index + 1} name`, limits.criterionName);
    const key = name.toLowerCase();
    if (names.has(key)) throw new RequestError(400, "Criterion names must be unique.");
    names.add(key);
    return {
      name,
      description: text(item.description, `Criterion ${index + 1} description`, limits.criterionDescription),
    };
  });
  return {
    title: text(title, "Rubric title", limits.title),
    assignmentInstructions: text(assignmentInstructions, "Assignment instructions", limits.instructions),
    criteria: entries,
  };
}

export function submissionInput(body) {
  const { rubricId, projectName, summary, codeExcerpt } = object(body);
  return {
    rubricId: id(rubricId, "Rubric ID"),
    projectName: text(projectName, "Project name", limits.projectName),
    summary: text(summary, "Summary", limits.summary),
    codeExcerpt: text(codeExcerpt, "Code excerpt", limits.codeExcerpt, true),
  };
}
