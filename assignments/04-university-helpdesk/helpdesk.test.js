import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, before, mock, test } from 'node:test';
import { createApp } from '../../src/app.js';
import { getUniversityInformation, unavailableMessage } from './tool.js';
import { lookupUniversityInformation } from './university-information.js';

let server;
let endpoint;
const modelRequests = [];
const modelReplies = [];
const toolLogs = [];

before(async () => {
  process.env.GEMINI_API_KEY = 'offline-gemini-key';
  process.env.GEMINI_MODEL = 'gemini-4-hydrogen';
  delete process.env.TAVILY_API_KEY;

  const fetchApp = globalThis.fetch;
  const printToolLog = console.info;
  mock.method(console, 'info', (...args) => {
    toolLogs.push(args);
    if (process.env.SHOW_TOOL_LOGS === '1') {
      printToolLog(...args);
    }
  });
  mock.method(globalThis, 'fetch', async (input, options) => {
    const request = new Request(input, options);
    const url = new URL(request.url);
    if (url.hostname === '127.0.0.1') {
      return fetchApp(request);
    }
    assert.equal(url.hostname, 'generativelanguage.googleapis.com');
    assert.equal(request.headers.get('x-goog-api-key'), 'offline-gemini-key');
    modelRequests.push(await request.json());
    assert.ok(modelReplies.length, 'Unexpected Gemini request');
    const reply = modelReplies.shift();
    return reply instanceof Response ? reply : Response.json({
      candidates: [{ content: { role: 'model', parts: reply }, finishReason: 'STOP' }],
    });
  });

  const { answerHelpdeskQuestion } = await import('./model.js');
  server = createApp(undefined, undefined, undefined, answerHelpdeskQuestion).listen(0, '127.0.0.1');
  await once(server, 'listening');
  endpoint = `http://127.0.0.1:${server.address().port}/helpdesk/chat`;
});

after(() => {
  server?.close();
  mock.restoreAll();
});

function post(body) {
  return fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function toolCall(topic) {
  return { functionCall: { name: 'get_university_information', args: { topic } } };
}

test('the lookup normalizes topics and the Zod tool validates and logs actual calls', async () => {
  const expected = 'The library is open from 8 AM to 10 PM.';
  assert.equal(lookupUniversityInformation('  LiBrArY  '), expected);
  assert.equal(lookupUniversityInformation('hostel Wi-Fi'), null);
  assert.equal(await getUniversityInformation.invoke({ topic: '  LiBrArY  ' }), expected);
  assert.equal(await getUniversityInformation.invoke({ topic: 'hostel Wi-Fi' }), unavailableMessage);
  await assert.rejects(getUniversityInformation.invoke({ topic: 123 }), /schema/i);
  await assert.rejects(getUniversityInformation.invoke({ topic: '  ' }), /schema/i);
  assert.deepEqual(toolLogs.splice(0), [
    ['get_university_information executed', { topic: 'LiBrArY', found: true }],
    ['get_university_information executed', { topic: 'hostel Wi-Fi', found: false }],
  ]);
});

test('invalid prompts return HTTP 400 before calling Gemini', async () => {
  for (const prompt of [undefined, null, 123, [], '', '  ']) {
    const response = await post({ prompt });
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { error: 'prompt must be a non-empty string.' });
  }
  assert.equal(modelRequests.length, 0);
});

test('the agent executes each requested lookup and returns only the final answer', async () => {
  const cases = [
    ['Can I enter the library at 9 PM?', ['library'], 'Yes. 9 PM is within the library hours of 8 AM to 10 PM.'],
    ['What time does the library close?', ['library'], 'The library closes at 10 PM.'],
    ['When must I pay fees?', ['fees'], 'The semester fee deadline is December 5.'],
    ['Is 70% attendance enough?', ['attendance'], 'No. 70% is below the required 75%.'],
    ['When are exams and fees due?', ['examination', 'fees'], 'Exams begin December 15. Fees are due December 5.'],
    ['Am I guaranteed a scholarship with 9.2 CGPA?', ['scholarship'], 'With a 9.2 CGPA you are eligible to apply. An award is not guaranteed.'],
    ['When are fees due, and what is the hostel Wi-Fi password?', ['fees', 'hostel Wi-Fi'],
      'Fees are due December 5. The hostel Wi-Fi password is unavailable.'],
  ];

  for (const [prompt, topics, text] of cases) {
    const firstRequest = modelRequests.length;
    modelReplies.push(topics.map(toolCall), [{ text }]);
    const response = await post({ prompt: ` ${prompt} ` });
    assert.equal(response.status, 200, prompt);
    assert.deepEqual(await response.json(), { response: text });

    const [initial, afterLookup] = modelRequests.slice(firstRequest);
    assert.equal(initial.contents[0].parts[0].text, prompt);
    const declarations = initial.tools.flatMap(({ functionDeclarations }) => functionDeclarations ?? []);
    assert.deepEqual(declarations.map(({ name }) => name), ['get_university_information']);
    const references = afterLookup.contents.flatMap(({ parts }) => parts)
      .filter(({ functionResponse }) => functionResponse);
    assert.equal(references.length, topics.length);
    for (const topic of topics) {
      const policy = lookupUniversityInformation(topic);
      const information = policy ?? unavailableMessage;
      assert.ok(references.some((part) => JSON.stringify(part).includes(information)), topic);
      assert.ok(!JSON.stringify(initial).includes(information), 'Policy leaked into initial prompt');
    }
    assert.deepEqual(toolLogs.splice(0).map(([, details]) => details).sort((a, b) => (
      a.topic.localeCompare(b.topic)
    )), [...topics].sort().map((topic) => ({ topic, found: lookupUniversityInformation(topic) !== null })));
  }
});

test('unsupported topics and skipped lookups cannot return guessed policies', async () => {
  const guessed = [{ text: 'The Wi-Fi password is university123.' }];
  modelReplies.push([toolCall('hostel Wi-Fi')], guessed, guessed);

  for (let index = 0; index < 2; index += 1) {
    const response = await post({ prompt: 'What is the hostel Wi-Fi password?' });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { response: unavailableMessage });
  }
  assert.deepEqual(toolLogs.splice(0), [
    ['get_university_information executed', { topic: 'hostel Wi-Fi', found: false }],
  ]);
});

test('blank answers and upstream failures return generic HTTP 502 errors', async () => {
  modelReplies.push(
    [{ text: '  ' }],
    Response.json({ error: { message: 'Private upstream error' } }, { status: 403 }),
  );
  for (let index = 0; index < 2; index += 1) {
    const response = await post({ prompt: 'When are examinations?' });
    assert.equal(response.status, 502);
    assert.deepEqual(await response.json(), { error: 'Unable to answer the helpdesk question.' });
  }
});
