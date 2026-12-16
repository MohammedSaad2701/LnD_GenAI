import { limits } from "../shared/limits.js";
import { RequestError } from "./validation.js";

export function createLlmService(model) {
  return {
    async generateText(instructions, evidence) {
      try {
        const response = await model.invoke([
          { role: "system", content: instructions },
          { role: "user", content: JSON.stringify(evidence) },
        ]);
        const text = response.text?.trim();
        if (!text || text.length > limits.feedback) throw new Error("Invalid model output");
        return text;
      } catch {
        throw new RequestError(502, "The AI provider did not return usable feedback. Try again.");
      }
    },
  };
}
