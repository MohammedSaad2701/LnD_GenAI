import { createSyntheticModel, preferredLanguageQuestion } from "./fixtures/synthetic-model.js";
import { createTutorMemory } from "./tutor-memory.js";
import { generateTutorReply } from "./tutor-service.js";

const sharedHistory = [];
const memory = createTutorMemory();

const stages = [
  ["stateless", (model, _id, prompt) => generateTutorReply(model, prompt)],
  ["shared array", async (model, _id, prompt) => {
    const response = await generateTutorReply(model, prompt, sharedHistory);
    sharedHistory.push({ role: "user", content: prompt }, { role: "assistant", content: response });
    return response;
  }],
  ["per-ID Map", (model, id, prompt) =>
    memory.reply(id, prompt, history => generateTutorReply(model, prompt, history))],
];

for (const [stage, reply] of stages) {
  const model = createSyntheticModel();
  await reply(model, "chat-a", "My preferred language is JavaScript.");
  for (const conversationId of ["chat-b", "chat-a"]) {
    const response = await reply(model, conversationId, preferredLanguageQuestion);
    console.log(JSON.stringify({ stage, conversationId, messages: model.calls.at(-1), response }));
  }
}
