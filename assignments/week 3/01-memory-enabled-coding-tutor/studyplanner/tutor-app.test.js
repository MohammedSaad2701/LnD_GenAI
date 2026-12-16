import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import {
  closureExample, createSyntheticModel, explainClosures, preferredLanguageQuestion, simplifyExample,
} from "./fixtures/synthetic-model.js";
import { createTutorApp } from "./tutor-app.js";

async function start(t, model) {
  const server = createTutorApp(model).listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}/api/tutor`;
  const stop = () => new Promise(resolve => server.close(resolve));
  t.after(stop);

  return {
    stop,
    async chat(body, status = 200) {
      const response = await fetch(`${base}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      assert.equal(response.status, status);
      return response.json();
    },
    async clear(id, status = 204) {
      const response = await fetch(`${base}/conversations/${encodeURIComponent(id)}`, { method: "DELETE" });
      assert.equal(response.status, status);
      if (status === 204) assert.equal(await response.text(), "");
    },
  };
}

test("recalls each conversation, uses earlier assistant replies, and clears only one ID", async t => {
  const model = createSyntheticModel();
  const api = await start(t, model);
  const ask = (conversationId, prompt) => api.chat({ conversationId, prompt });
  await ask("chat-a", "My preferred language is JavaScript.");
  await ask("chat-b", "My preferred language is Python.");
  assert.deepEqual(await ask("chat-a", preferredLanguageQuestion), {
    conversationId: "chat-a", response: "My preferred language is JavaScript.",
  });
  assert.match((await ask("chat-b", preferredLanguageQuestion)).response, /Python/);
  assert.ok(!JSON.stringify(model.calls.at(-1)).includes("JavaScript"));

  await ask("chat-a", explainClosures);
  assert.match((await ask("chat-a", simplifyExample)).response, /inner function remembers count/);
  assert.deepEqual(model.calls.at(-1).slice(-3), [
    { role: "user", content: explainClosures },
    { role: "assistant", content: closureExample },
    { role: "user", content: simplifyExample },
  ]);
  await api.clear("chat-a");
  await api.clear("chat-a");
  assert.match((await ask("chat-a", preferredLanguageQuestion)).response, /not told me/);
  assert.deepEqual(model.calls.at(-1).map(message => message.role), ["system", "user"]);
  assert.match((await ask("chat-b", preferredLanguageQuestion)).response, /Python/);
});

test("invalid requests and failed generations leave successful history intact", async t => {
  const model = createSyntheticModel();
  const api = await start(t, model);
  for (const body of [
    { prompt: "Hello" }, { conversationId: "chat-a", prompt: " " },
    { conversationId: "bad id", prompt: "Hello" }, { conversationId: "chat-a", prompt: "a".repeat(4001) },
  ]) await api.chat(body, 400);
  await api.clear("bad id", 400);
  assert.equal(model.calls.length, 0);

  await api.chat({ conversationId: "chat-a", prompt: "My preferred language is JavaScript." });
  for (const prompt of ["Simulate provider failure", "Simulate empty response"]) {
    await api.chat({ conversationId: "chat-a", prompt }, 502);
  }
  const recalled = await api.chat({ conversationId: "chat-a", prompt: preferredLanguageQuestion });
  assert.match(recalled.response, /JavaScript/);
  assert.deepEqual(model.calls.at(-1).map(message => message.role), ["system", "user", "assistant", "user"]);
  assert.ok(!JSON.stringify(model.calls.at(-1)).includes("Simulate"));
});

test("a fresh backend instance starts with empty memory", async t => {
  const model = createSyntheticModel();
  const before = await start(t, model);
  await before.chat({ conversationId: "chat-a", prompt: "My preferred language is JavaScript." });
  await before.stop();
  const after = await start(t, model);
  const response = await after.chat({ conversationId: "chat-a", prompt: preferredLanguageQuestion });
  assert.match(response.response, /not told me/);
  assert.deepEqual(model.calls.at(-1).map(message => message.role), ["system", "user"]);
});
