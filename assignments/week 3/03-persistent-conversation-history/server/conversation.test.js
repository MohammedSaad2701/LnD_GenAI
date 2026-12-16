import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import test from "node:test";
import mongoose from "mongoose";
import {
  createSyntheticModel, preferredLanguageQuestion,
} from "../../01-memory-enabled-coding-tutor/studyPlanner/fixtures/synthetic-model.js";
import { createApp } from "./app.js";
import { createConversationStore } from "./conversation-store.js";
import { getModels } from "./models.js";

const uri = process.env.TEST_MONGO_URI;
const chatPath = "/api/tutor/chat";
const listPath = "/api/conversations";
const messagesPath = id => `${listPath}/${id}/messages`;

test("persists, retrieves and isolates conversation history across backend restarts", {
  skip: !uri && "Set TEST_MONGO_URI to a MongoDB replica set to run the HTTP integration test.",
}, async t => {
  const options = { dbName: `tutor_test_${randomUUID()}`, serverSelectionTimeoutMS: 5000 };
  const model = createSyntheticModel();
  let connection;
  let server;
  const closeServer = async () => {
    if (server?.listening) await new Promise(resolve => server.close(resolve));
  };
  t.after(async () => {
    await closeServer();
    if (connection?.readyState !== 1) connection = await mongoose.createConnection(uri, options).asPromise();
    try {
      await connection.dropDatabase();
    } finally {
      await connection.close();
    }
  });

  async function start() {
    connection = await mongoose.createConnection(uri, options).asPromise();
    const store = createConversationStore(connection);
    await store.initialize();
    server = createApp(store, model).listen(0, "127.0.0.1");
    await once(server, "listening");
    return getModels(connection);
  }

  async function request(path, status, data) {
    const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`, data === undefined ? {} : {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const payload = await response.json();
    assert.equal(response.status, status, JSON.stringify(payload));
    return payload;
  }

  const { Conversation, Message } = await start();
  assert.ok((await Message.listIndexes()).some(index =>
    JSON.stringify(index.key) === JSON.stringify({ conversationId: 1, createdAt: 1, _id: 1 })));

  await request(chatPath, 400, { prompt: "Hi" });
  await request(chatPath, 400, { conversationId: "chat-a", prompt: " " });
  await request(messagesPath("bad%20id"), 400);
  await request(messagesPath("unknown"), 404);
  assert.deepEqual(await request(listPath, 200), []);
  assert.equal(model.calls.length, 0);

  const firstPrompt = ("My preferred language is JavaScript. " + "Synthetic context. ".repeat(8)).trim();
  const first = await request(chatPath, 200, { conversationId: "chat-a", prompt: firstPrompt });
  assert.deepEqual(first, { conversationId: "chat-a", response: "Got it." });
  assert.equal(await Conversation.countDocuments(), 1);
  assert.equal(await Message.countDocuments(), 2);

  const rows = await Message.find({ conversationId: "chat-a" }).sort({ _id: 1 }).lean();
  assert.equal(rows[0].createdAt.getTime(), rows[1].createdAt.getTime());
  assert.deepEqual(rows.map(row => row.role), ["user", "assistant"]);

  await request(chatPath, 200, { conversationId: "chat-a", prompt: preferredLanguageQuestion });
  assert.equal(await Conversation.countDocuments(), 1);
  assert.equal(await Message.countDocuments(), 4);
  const original = await Conversation.findById("chat-a").lean();
  assert.equal(original.title, firstPrompt.slice(0, 100));

  await closeServer();
  await connection.close();
  const restarted = await start();
  const recalled = await request(chatPath, 200, { conversationId: "chat-a", prompt: preferredLanguageQuestion });
  assert.match(recalled.response, /JavaScript/);
  assert.deepEqual(Object.keys(model.calls.at(-1)[1]).sort(), ["content", "role"]);
  assert.equal(model.calls.at(-1)[1].content, firstPrompt);
  assert.equal((await restarted.Conversation.findById("chat-a")).createdAt.getTime(), original.createdAt.getTime());

  const separate = await request(chatPath, 200, { conversationId: "chat-b", prompt: preferredLanguageQuestion });
  assert.match(separate.response, /not told me/);
  assert.deepEqual(model.calls.at(-1).map(message => message.role), ["system", "user"]);

  const callsBeforeRead = model.calls.length;
  const list = await request(listPath, 200);
  assert.deepEqual(list.map(row => row.id), ["chat-b", "chat-a"]);
  assert.deepEqual(list.map(row => row.title), [preferredLanguageQuestion, original.title]);
  assert.deepEqual(Object.keys(list[0]).sort(), ["id", "title", "updatedAt"]);
  const thread = await request(messagesPath("chat-a"), 200);
  assert.equal(thread.conversationId, "chat-a");
  assert.deepEqual(thread.messages.map(message => message.role),
    ["user", "assistant", "user", "assistant", "user", "assistant"]);
  assert.deepEqual(thread.messages[0], { role: "user", content: firstPrompt });
  assert.equal(model.calls.length, callsBeforeRead);

  await request(chatPath, 502, { conversationId: "chat-a", prompt: "Simulate empty response" });
  await request(chatPath, 502, { conversationId: "failed", prompt: "Simulate provider failure" });
  await request(messagesPath("failed"), 404);
  assert.equal(await restarted.Message.countDocuments({ conversationId: "chat-a" }), 6);

  const partialWrite = t.mock.method(restarted.Message, "insertMany", async (entries, { session }) => {
    await restarted.Message.create([entries[0]], { session });
    throw new Error("Synthetic failure between message writes");
  });
  try {
    await request(chatPath, 500, { conversationId: "rolled-back", prompt: "Hello" });
    await request(messagesPath("rolled-back"), 404);
    assert.equal(await restarted.Message.countDocuments({ conversationId: "rolled-back" }), 0);
  } finally {
    partialWrite.mock.restore();
  }

  await connection.close();
  const callsBeforeDisconnect = model.calls.length;
  await request(listPath, 500);
  await request(messagesPath("chat-a"), 500);
  await request(chatPath, 500, { conversationId: "chat-a", prompt: "Hello" });
  assert.equal(model.calls.length, callsBeforeDisconnect);
});
