import { tutorPrompt } from "./tutor-prompt.js";

export class TutorProviderError extends Error {}

export async function generateTutorReply(model, prompt, history = []) {
  try {
    const result = await model.invoke([
      { role: "system", content: tutorPrompt },
      ...history,
      { role: "user", content: prompt },
    ]);
    const response = result.text?.trim();
    if (!response) throw new Error("Empty response");
    return response;
  } catch {
    throw new TutorProviderError("The tutor could not generate a response. Try again.");
  }
}
