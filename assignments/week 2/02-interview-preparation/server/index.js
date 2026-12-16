import "dotenv/config";
import { ChatGoogle } from "@langchain/google";
import mongoose from "mongoose";
import { createApp } from "./app.js";
import { createInterviewService } from "./interview-service.js";

const { MONGO_URI, GEMINI_API_KEY, GEMINI_MODEL = "gemini-3.5-flash-lite", API_PORT = "8002" } = process.env;
if (!MONGO_URI?.trim() || !GEMINI_API_KEY?.trim()) {
  throw new Error("Set MONGO_URI and GEMINI_API_KEY in the assignment's .env file.");
}

await mongoose.connect(MONGO_URI);
const model = new ChatGoogle({
  model: GEMINI_MODEL,
  apiKey: GEMINI_API_KEY,
  temperature: 0.2,
  maxOutputTokens: 4096,
  timeout: 30000,
  maxRetries: 0,
});
const app = createApp(createInterviewService(model));
app.listen(Number(API_PORT), "127.0.0.1", () => {
  console.log(`Interview workspace listening at http://127.0.0.1:${API_PORT}`);
});
