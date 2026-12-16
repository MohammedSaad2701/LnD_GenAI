import assert from "node:assert/strict";
import test from "node:test";
import { createTutorMemory } from "./tutor-memory.js";

test("memory records complete turns in order and isolates IDs", async () => {
  const memory = createTutorMemory();
  await memory.reply("a", "first", async history => {
    assert.deepEqual(history, []);
    return "answer";
  });
  await assert.rejects(memory.reply("a", "failed", async () => { throw new Error("failure"); }));
  await memory.reply("b", "other", async history => {
    assert.deepEqual(history, []);
    return "other answer";
  });
  await memory.reply("a", "follow-up", async history => {
    assert.deepEqual(history, [
      { role: "user", content: "first" },
      { role: "assistant", content: "answer" },
    ]);
    return "follow-up answer";
  });
});

test("overlapping turns for one ID receive history in request order", async () => {
  const memory = createTutorMemory();
  const first = memory.reply("a", "first", async () => "first answer");
  const second = memory.reply("a", "second", async history => {
    assert.equal(history.at(-1).content, "first answer");
    return "second answer";
  });
  await Promise.all([first, second]);
});

test("clearing during generation prevents a late reply from restoring history", async () => {
  const memory = createTutorMemory();
  const started = Promise.withResolvers();
  const response = Promise.withResolvers();
  const pending = memory.reply("a", "before clear", async () => {
    started.resolve();
    return response.promise;
  });

  await started.promise;
  memory.clear("a");
  await memory.reply("a", "after clear", async history => {
    assert.deepEqual(history, []);
    return "new reply";
  });
  response.resolve("late reply");
  await pending;

  await memory.reply("a", "follow-up", async history => {
    assert.deepEqual(history.map(message => message.content), ["after clear", "new reply"]);
    return "done";
  });
});
