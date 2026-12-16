import { evaluatorPrompt, interviewerPrompt, rubricInstructions } from "./prompts.js";
import { limits, RequestError } from "./validation.js";

export function createInterviewService(model) {
  async function invoke(system, record, format = text => text) {
    try {
      const result = await model.invoke([
        { role: "system", content: system },
        { role: "user", content: JSON.stringify(record) },
      ]);
      const text = result.text?.trim();
      if (!text) throw new Error("Empty response");
      return format(text);
    } catch {
      throw new RequestError(502, "The AI provider did not return a usable response. Try again.");
    }
  }

  return {
    generateQuestions(profile, questionCount) {
      return invoke(interviewerPrompt, { profile, questionCount }, text => {
        const json = text.match(/^```(?:json)?\s*([\s\S]+?)\s*```$/i)?.[1] ?? text;
        const items = JSON.parse(json);
        if (!Array.isArray(items) || items.length !== questionCount ||
            items.some(item => typeof item !== "string" || !item.trim() ||
              item.length > limits.question || /[\r\n]/.test(item))) {
          throw new Error("Invalid question set");
        }
        const questions = items.map(item => item.trim());
        if (new Set(questions.map(question => question.toLowerCase())).size !== questionCount) {
          throw new Error("Duplicate questions");
        }
        return questions.map((question, index) => `${index + 1}. ${question}`).join("\n");
      });
    },
    reviewAnswer(profile, question, answer, rubric) {
      const instructions = `${evaluatorPrompt}\n\n${rubricInstructions[rubric]}`;
      return invoke(instructions, { profile, question, answer }, text => {
        if (text.length > limits.feedback) throw new Error("Feedback too long");
        return text;
      });
    },
  };
}
