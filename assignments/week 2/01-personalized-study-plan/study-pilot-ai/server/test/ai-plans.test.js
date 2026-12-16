import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import { promisify } from "node:util";

const uri = process.env.TEST_MONGO_URI;
const demoEmail = "planner@example.com";
const run = promisify(execFile);

test("AI plan previews, confirmation, and regeneration through the authenticated API", { skip: !uri }, async t => {
  process.env.GEMINI_API_KEY = "test";
  process.env.JWT_SECRET = randomUUID();
  const { default: mongoose } = await import("mongoose");
  const { default: app } = await import("../app.js");
  const { default: StudyGoal } = await import("../models/StudyGoal.js");
  const { default: StudyPlan } = await import("../models/StudyPlan.js");
  const { llm } = await import("../services/llm.service.js");

  const dbName = "study_plan_test_" + randomUUID().replaceAll("-", "");
  await mongoose.connect(uri, { dbName });
  t.after(async () => {
    try {
      if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    } finally {
      await mongoose.disconnect();
    }
  });
  await StudyPlan.init();
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise(resolve => server.close(resolve)));

  const promptCalls = [];
  let answer = "Day 1: Practise React Hooks for 90 minutes.";
  t.mock.method(llm, "invoke", async messages => {
    promptCalls.push(messages);
    return { text: answer };
  });

  let cookie = "";
  async function request(path, { body, method = body ? "POST" : "GET", headers, status = 200 } = {}) {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api${path}`, {
      method,
      headers: { Cookie: cookie, "Content-Type": "application/json", "X-StudyPilot": "1", ...headers },
      body: JSON.stringify(body),
    });
    const payload = await response.json();
    assert.equal(response.status, status, JSON.stringify(payload));
    if (response.headers.has("set-cookie")) cookie = response.headers.get("set-cookie").split(";")[0];
    return payload;
  }
  const preview = (body, status) => request("/plans/preview", { body, status });
  const confirm = (body, status, headers) => request("/plans/confirm", { body, status, headers });

  await preview({ goalId: "invalid" }, 401);
  await request("/auth/signup", { body: { email: demoEmail, password: "synthetic-test-password" }, status: 201 });

  const seedUri = new URL(uri);
  seedUri.pathname = "/" + dbName;
  const seed = () => run(process.execPath, ["scripts/seed-react-goal.js", demoEmail], {
    cwd: new URL("../", import.meta.url),
    env: { ...process.env, MONGO_URI: seedUri.href },
  });
  await seed();
  await seed();

  const goals = await request("/goals");
  assert.equal(goals.length, 1);
  const [goal] = goals;
  const goalId = goal._id;
  assert.equal(goal.subject, "React");
  assert.deepEqual(goal.topics, ["Hooks", "Routing", "Redux"]);
  assert.equal(goal.proficiency, "Beginner");
  assert.equal(goal.hoursPerDay, 1.5);
  const deadline = new Date();
  deadline.setUTCHours(0, 0, 0, 0);
  deadline.setUTCDate(deadline.getUTCDate() + 4);
  assert.equal(goal.deadline, deadline.toISOString());

  await preview({ goalId: "invalid" }, 400);
  await preview({ goalId: "000000000000000000000000" }, 404);
  assert.equal(promptCalls.length, 0);
  const first = await preview({ goalId, deadline: "invalid", hoursPerDay: 24 });
  assert.deepEqual(first, {
    goalId, days: 5, availableHours: 7.5, goalVersion: goal.updatedAt, generatedPlan: answer,
  });
  assert.match(promptCalls[0][1].content, /Hooks, Routing, Redux/);
  assert.match(promptCalls[0][1].content, /Current Proficiency: Beginner/);
  assert.match(promptCalls[0][1].content, /Hours Per Day: 1\.5/);
  assert.match(promptCalls[0][1].content, /Total Available Hours: 7\.5/);

  answer = "Day 1: Practise Routing for 90 minutes.";
  const renewed = await preview({ goalId });
  assert.equal(renewed.generatedPlan, answer);
  assert.equal(await StudyPlan.countDocuments(), 0);

  const approved = { goalId, goalVersion: renewed.goalVersion, generatedPlan: "Edited student draft" };
  await confirm({ ...approved, generatedPlan: " " }, 400);
  await confirm({ ...approved, generatedPlan: "x".repeat(50_001) }, 400);
  await confirm({ ...approved, goalVersion: "invalid" }, 400);
  assert.equal(await StudyPlan.countDocuments(), 0);

  const saved = await confirm(approved, 201);
  assert.equal(saved.goalId, goalId);
  assert.equal(saved.generatedPlan, approved.generatedPlan);
  assert.equal(saved.source, "ai");
  assert.equal(await StudyPlan.countDocuments(), 1);
  assert.equal(promptCalls.length, 2);

  const largeDraft = { ...approved, generatedPlan: "界".repeat(50_000) };
  const headers = { "Idempotency-Key": randomUUID() };
  const [savedA, savedB] = await Promise.all([confirm(largeDraft, 201, headers), confirm(largeDraft, 201, headers)]);
  assert.equal(savedA._id, savedB._id);
  assert.equal(savedA.generatedPlan, largeDraft.generatedPlan);
  assert.equal(savedA.confirmationKey, undefined);
  await confirm(approved, 409, headers);
  assert.equal(await StudyPlan.countDocuments(), 2);

  await request(`/goals/${goalId}`, { method: "PATCH", body: { hoursPerDay: 2 } });
  await confirm(approved, 409);
  const dates = [
    { offset: 0, status: 200 },
    { offset: -1, status: 400 },
    { offset: 30, status: 400 },
  ];
  let current;
  for (const { offset, status } of dates) {
    const date = new Date();
    date.setUTCDate(date.getUTCDate() + offset);
    const modified = await request(`/goals/${goalId}`, { method: "PATCH", body: { deadline: date } });
    current = await preview({ goalId }, status);
    if (status === 400) await confirm({ ...approved, goalVersion: modified.updatedAt }, 400);
    else assert.equal(current.days, 1);
  }
  assert.equal(promptCalls.length, 3);

  await request(`/goals/${goalId}`, { method: "PATCH", body: { deadline } });
  answer = "  ";
  await preview({ goalId }, 502);
  assert.equal(await StudyPlan.countDocuments(), 2);
  const failure = t.mock.method(StudyGoal, "findOne", () => { throw new Error("offline"); });
  await preview({ goalId }, 500);
  failure.mock.restore();

  await request("/auth/signup", { body: { email: "other@example.com", password: "synthetic-test-password" }, status: 201 });
  await preview({ goalId }, 404);
  await confirm(approved, 404);
  assert.equal(await StudyPlan.countDocuments(), 2);
});
