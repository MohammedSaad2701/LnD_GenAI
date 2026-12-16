import { llm } from "../services/llm.service.js";
import { STUDY_ASSISTANT_SYSTEM_PROMPT } from "../prompts/ChatSystemPrompt.js";
import StudyPlan from "../models/StudyPlan.js";
import Conversation from "../models/Conversation.js";
import { validId, validPrompt, reply } from "../services/memory.service.js";

export async function chat(req, res) {
  const { prompt, conversationId } = req.body ?? {};
  if (!validId(conversationId) || !validPrompt(prompt)) {
    return res.status(400).json({ error: "Provide a chat ID and 1–4000 characters." });
  }

  const thread = await Conversation.findOne({ _id: conversationId, owner: req.owner });
  if (!thread) return res.status(404).json({ error: "Conversation not found" });
  // Keep even worst-case UTF-8 transcripts below MongoDB's document size limit.
  if (thread.messages.length >= 200) {
    return res.status(409).json({ error: "100 turns reached. Start a new chat." });
  }
  const plan = thread.planId
    ? await StudyPlan.findOne({ _id: thread.planId, owner: req.owner }).populate({ path: "goalId", match: { owner: req.owner } }).lean()
    : null;
  if (thread.planId && !plan) {
    return res.status(409).json({ error: "Plan deleted. Start a new chat." });
  }

  let response;
  try {
    const system = STUDY_ASSISTANT_SYSTEM_PROMPT + "\nToday's date (India): " +
      new Date().toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "long" });
    response = await reply(thread, prompt.trim(), plan, system, llm);
  } catch {
    return res.status(502).json({ error: "AI service failed. Try again." });
  }
  try {
    await thread.save();
  } catch (err) {
    if (err.name !== "VersionError" && err.name !== "DocumentNotFoundError") throw err;
    return res.status(409).json({ error: "Chat changed. Reload before retrying." });
  }
  res.json({ response, title: thread.title });
}
