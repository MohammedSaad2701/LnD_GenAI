import "dotenv/config";
import { ChatGoogle } from "@langchain/google";
import mongoose from "mongoose";
import { createApp } from "./app.js";
import { createLlmService } from "./llm-service.js";
import { Review, Rubric, Submission } from "./models.js";

const { MONGO_URI, GEMINI_API_KEY, GEMINI_MODEL = "gemini-3.5-flash-lite", API_PORT = "8003" } = process.env;
if (!MONGO_URI?.trim() || !GEMINI_API_KEY?.trim()) {
  throw new Error("Set MONGO_URI and GEMINI_API_KEY in the assignment's .env file.");
}

await mongoose.connect(MONGO_URI);
await Promise.all([Review.init(), Rubric.init(), Submission.init()]);
const llm = createLlmService(new ChatGoogle({
  model: GEMINI_MODEL,
  apiKey: GEMINI_API_KEY,
  temperature: 0.2,
  maxOutputTokens: 5000,
  timeout: 30000,
  maxRetries: 0,
}));

createApp(llm).listen(Number(API_PORT), "127.0.0.1", () => {
  console.log(`Project review dashboard API at http://127.0.0.1:${API_PORT}`);
});
