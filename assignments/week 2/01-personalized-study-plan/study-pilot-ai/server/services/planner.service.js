import { llm } from "./llm.service.js";

import {
  STUDY_PLANNER_SYSTEM_PROMPT,
  buildStudyPlannerPrompt,
} from "../prompts/GoalPrompt.js";

export async function generateStudyPlan(goal, budget) {

  // Step 1 — Build the dynamic user prompt
  const prompt = buildStudyPlannerPrompt(goal, budget);

  // Step 2 — Prepare messages
  const messages = [
    {
      role: "system",
      content: STUDY_PLANNER_SYSTEM_PROMPT,
    },
    {
      role: "user",
      content: prompt,
    },
  ];

  // Step 3 — Invoke the LLM
  const result = await llm.invoke(messages);

  // Step 4 — Extract AI response
  const generatedPlan = result.text?.trim();

  // Step 5 — Validate AI response
  if (!generatedPlan) {
    throw new Error("AI returned an empty study plan");
  }

  // Step 6 — Return the generated plan
  return generatedPlan;
}
