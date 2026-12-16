import StudyGoal from "../models/StudyGoal.js";
import StudyPlan, { maxPlanLength } from "../models/StudyPlan.js";
import { generateStudyPlan } from "../services/planner.service.js";
import { calculateStudyBudget } from "../services/study-budget.js";

export function validateConfirmation(req, res, next) {
  const { goalVersion, generatedPlan } = req.body ?? {};
  const confirmationKey = req.get("Idempotency-Key");
  const version = typeof goalVersion === "string" ? new Date(goalVersion) : null;
  if (!version || !Number.isFinite(version.getTime()) || version.toISOString() !== goalVersion) {
    return res.status(400).json({ error: "Use the goal version returned by preview." });
  }
  if (typeof generatedPlan !== "string" || !generatedPlan.trim() || generatedPlan.length > maxPlanLength) {
    return res.status(400).json({ error: `The approved draft must contain 1–${maxPlanLength} characters.` });
  }
  if (confirmationKey !== undefined && !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(confirmationKey)) {
    return res.status(400).json({ error: "Idempotency-Key must be a UUID." });
  }
  res.locals.confirmation = { goalVersion, generatedPlan, confirmationKey };
  next();
}

export async function preparePlan(req, res, next) {
  const { goalId } = req.body ?? {};
  if (typeof goalId !== "string" || !/^[a-f0-9]{24}$/i.test(goalId)) {
    return res.status(400).json({ error: "A valid goal ID is required." });
  }

  const goal = await StudyGoal.findOne({ _id: goalId, owner: req.owner });
  if (!goal) return res.status(404).json({ error: "Study goal not found." });

  const goalVersion = goal.updatedAt.toISOString();
  const { confirmation } = res.locals;
  if (confirmation && confirmation.goalVersion !== goalVersion) {
    return res.status(409).json({ error: "The goal changed. Preview a new plan before confirming." });
  }

  let budget;
  try {
    budget = calculateStudyBudget(goal);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return res.status(400).json({ error: error.message });
  }

  Object.assign(res.locals, { goal, goalVersion, budget });
  next();
}

export async function generateDraft(_req, res, next) {
  const { goal, budget } = res.locals;
  try {
    const generatedPlan = await generateStudyPlan(goal, budget);
    if (generatedPlan.length > maxPlanLength) throw new Error("Draft exceeds the storage limit");
    res.locals.generatedPlan = generatedPlan;
  } catch {
    return res.status(502).json({ error: "Could not generate a study plan. Try again." });
  }
  next();
}

export function previewPlan(_req, res) {
  const { goal, goalVersion, budget, generatedPlan } = res.locals;
  return res.json({ goalId: goal.id, ...budget, goalVersion, generatedPlan });
}

export async function saveAiPlan(req, res) {
  const { goal, confirmation } = res.locals;
  const generatedPlan = confirmation?.generatedPlan ?? res.locals.generatedPlan;
  const confirmationKey = confirmation?.confirmationKey?.toLowerCase();
  const fields = {
    owner: req.owner,
    goalId: goal._id,
    title: `AI Study Plan: ${goal.subject}`.slice(0, 120),
    generatedPlan,
    source: "ai",
    confirmationKey,
    tasks: [],
  };

  try {
    const saved = await StudyPlan.create(fields);
    return res.status(201).json(saved);
  } catch (error) {
    if (!confirmationKey || error.code !== 11000 || !error.keyPattern?.confirmationKey) throw error;
    const saved = await StudyPlan.findOne({ owner: req.owner, confirmationKey });
    if (!saved || !saved.goalId.equals(goal._id) || saved.generatedPlan !== generatedPlan) {
      return res.status(409).json({ error: "This confirmation key already belongs to a different draft." });
    }
    return res.status(201).json(saved);
  }
}
