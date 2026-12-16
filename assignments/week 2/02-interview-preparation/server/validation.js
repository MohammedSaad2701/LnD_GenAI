export const experienceLevels = ["Beginner", "Intermediate", "Advanced"];
export const rubrics = ["conceptual", "coding"];
export const limits = {
  role: 120,
  topics: 20,
  topic: 160,
  question: 2000,
  answer: 12000,
  feedback: 12000,
  questionCount: 10,
};

export class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function requiredText(value, label, maxLength) {
  if (typeof value !== "string" || !value.trim() || value.length > maxLength) {
    throw new RequestError(400, `${label} must contain 1–${maxLength} characters.`);
  }
  return value.trim();
}

export function validateProfile({ role, experienceLevel, topics }) {
  role = requiredText(role, "Role", limits.role);
  if (!experienceLevels.includes(experienceLevel)) {
    throw new RequestError(400, "Choose Beginner, Intermediate, or Advanced.");
  }
  if (!Array.isArray(topics) || topics.length < 1 || topics.length > limits.topics) {
    throw new RequestError(400, "Provide 1–20 topics.");
  }
  return { role, experienceLevel, topics: topics.map(topic => requiredText(topic, "Each topic", limits.topic)) };
}
