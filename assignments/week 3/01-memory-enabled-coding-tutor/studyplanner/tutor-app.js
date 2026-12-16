import express from "express";
import { createTutorMemory } from "./tutor-memory.js";
import { generateTutorReply, TutorProviderError } from "./tutor-service.js";

const validId = value => typeof value === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(value);
const validPrompt = value => typeof value === "string" && value.length <= 4000 && Boolean(value.trim());
const invalidId = "Conversation ID must be 1–64 letters, digits, underscores, or hyphens.";

export function createTutorApp(model) {
  const app = express();
  const memory = createTutorMemory();

  app.use(express.json({ limit: "32kb" }));

  app.post("/api/tutor/chat", async (req, res) => {
    const { conversationId, prompt } = req.body ?? {};
    if (!validId(conversationId)) return res.status(400).json({ error: invalidId });
    if (!validPrompt(prompt)) return res.status(400).json({ error: "Prompt must contain 1–4000 characters." });

    const current = prompt.trim();
    const response = await memory.reply(conversationId, current, history =>
      generateTutorReply(model, current, history));
    res.json({ conversationId, response });
  });

  app.delete("/api/tutor/conversations/:id", (req, res) => {
    if (!validId(req.params.id)) return res.status(400).json({ error: invalidId });
    memory.clear(req.params.id);
    res.sendStatus(204);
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
