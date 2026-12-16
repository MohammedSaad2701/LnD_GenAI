import express from "express";
import {
  generateTutorReply, TutorProviderError,
} from "../../01-memory-enabled-coding-tutor/studyPlanner/tutor-service.js";

const validId = value => typeof value === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(value);
const validPrompt = value => typeof value === "string" && value.length <= 4000 && Boolean(value.trim());
const invalidId = "Conversation ID must be 1–64 letters, digits, underscores, or hyphens.";

export function createApp(store, model) {
  const app = express();
  app.use(express.json({ limit: "32kb" }));

  app.post("/api/tutor/chat", async (req, res) => {
    const { conversationId, prompt } = req.body ?? {};
    if (!validId(conversationId)) return res.status(400).json({ error: invalidId });
    if (!validPrompt(prompt)) return res.status(400).json({ error: "Prompt must contain 1–4000 characters." });

    const current = prompt.trim();
    const history = await store.readMessages(conversationId);
    const response = await generateTutorReply(model, current, history);
    await store.saveTurn(conversationId, current, response);
    res.json({ conversationId, response });
  });

  app.get("/api/conversations", async (_req, res) => {
    res.json(await store.list());
  });

  app.get("/api/conversations/:id/messages", async (req, res) => {
    const { id } = req.params;
    if (!validId(id)) return res.status(400).json({ error: invalidId });
    if (!await store.exists(id)) return res.status(404).json({ error: "Conversation not found." });
    res.json({ conversationId: id, messages: await store.readMessages(id) });
  });

  app.use((error, _req, res, next) => {
    if (res.headersSent) return next(error);
    if (error instanceof TutorProviderError) return res.status(502).json({ error: error.message });
    if (error instanceof URIError || ["entity.parse.failed", "entity.too.large"].includes(error.type)) {
      return res.status(400).json({ error: "Provide a valid request within the size limit." });
    }
    res.status(500).json({ error: "The server could not complete the request." });
  });

  return app;
}
