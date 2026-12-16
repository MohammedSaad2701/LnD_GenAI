import "dotenv/config";
import { ChatGoogle } from "@langchain/google";
import mongoose from "mongoose";
import { createApp } from "./app.js";
import { createConversationStore } from "./conversation-store.js";

const { MONGO_URI, GEMINI_API_KEY, GEMINI_MODEL = "gemini-3.5-flash-lite", PORT = "8085" } = process.env;
if (!MONGO_URI?.trim() || !GEMINI_API_KEY?.trim()) {
  throw new Error("Set MONGO_URI and GEMINI_API_KEY in the assignment's .env file.");
}

const connection = await mongoose.createConnection(MONGO_URI, {
  serverSelectionTimeoutMS: 5000,
}).asPromise();
const store = createConversationStore(connection);
await store.initialize();

const model = new ChatGoogle({
  model: GEMINI_MODEL,
  apiKey: GEMINI_API_KEY,
  temperature: 0.2,
  maxOutputTokens: 2048,
  timeout: 30000,
  maxRetries: 0,
});

createApp(store, model).listen(Number(PORT), "127.0.0.1", () => {
  console.log(`Persistent tutor listening at http://127.0.0.1:${PORT}`);
});
