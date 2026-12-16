import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, before, mock, test } from 'node:test';
import { createApp } from '../../src/app.js';

const profile = {
  targetRole: 'Backend Developer',
  currentSkills: ['Node.js'],
  experienceLevel: 'Fresher',
  location: 'India',
};
const sourceUrl = 'https://careers.example.com/jobs/backend';
const sourceContent = 'An entry-level backend role in India lists Node.js and SQL.';
const searchToolName = 'tavily_search';
let server;
let endpoint;
let modelRequests;
let searchRequests;
let geminiReplies;
let tavilyResults;
let searchFailed;

function reset() {
  modelRequests = [];
  searchRequests = [];
  geminiReplies = [];
  tavilyResults = [{ url: sourceUrl, title: 'Backend role', content: sourceContent }];
  searchFailed = false;
}

before(async () => {
  process.env.GEMINI_API_KEY = 'offline-gemini-key';
  process.env.GEMINI_MODEL = 'gemini-4-hydrogen';
  process.env.TAVILY_API_KEY = 'offline-tavily-key';

  const fetchApp = globalThis.fetch;
  mock.method(globalThis, 'fetch', async (input, options) => {
    const request = new Request(input, options);
    const url = new URL(request.url);
    if (url.hostname === '127.0.0.1') {
      return fetchApp(request);
    }
    if (url.hostname === 'api.tavily.com') {
      assert.equal(url.pathname, '/search');
      assert.equal(request.headers.get('authorization'), 'Bearer offline-tavily-key');
      searchRequests.push(await request.json());
      if (searchFailed) {
        throw new Error('Private Tavily network error');
      }
      return Response.json({ results: tavilyResults });
    }
    assert.equal(url.hostname, 'generativelanguage.googleapis.com');
    assert.equal(request.headers.get('x-goog-api-key'), 'offline-gemini-key');
    modelRequests.push(await request.json());
    assert.ok(geminiReplies.length, 'Unexpected Gemini request');
    return Response.json({
      candidates: [{ content: { role: 'model', parts: [geminiReplies.shift()] }, finishReason: 'STOP' }],
    });
  });

  const { analyzeCareer } = await import('./model.js');
  server = createApp(undefined, undefined, analyzeCareer).listen(0, '127.0.0.1');
  await once(server, 'listening');
  endpoint = `http://127.0.0.1:${server.address().port}/career/analyze`;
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

function toolCall(query) {
  return { functionCall: { name: searchToolName, args: { query, timeRange: 'month' } } };
}

function report(url) {
  return [
    'Current market requirements',
    'A posting lists Node.js and SQL [1].',
    'Existing strengths',
    'You already know Node.js.',
    'Skill gaps and priorities',
    'Start with SQL and database testing.',
    'Learning roadmap',
    'Week 1: Write joins and explain their output.',
    'Week 2: Build a small API backed by PostgreSQL.',
    'Project recommendations',
    'Build an inventory API with tested database queries.',
    'Sources',
    url,
  ].join('\n');
}

test('invalid profiles return HTTP 400 without calling Gemini or Tavily', async () => {
  reset();
  for (const invalid of [
    { targetRole: undefined }, { targetRole: '  ' }, { experienceLevel: 1 }, { location: '' },
    { currentSkills: undefined }, { currentSkills: 'React' }, { currentSkills: ['SQL', 2] },
    { currentSkills: [' '] }, { weeksAvailable: 0 }, { weeksAvailable: 13 },
    { weeksAvailable: 2.5 }, { weeksAvailable: '2' },
  ]) {
    assert.equal((await post({ ...profile, ...invalid })).status, 400);
  }
  assert.equal(modelRequests.length, 0);
  assert.equal(searchRequests.length, 0);
});

test('the agent receives the profile, runs Tavily and returns only final sourced text', async () => {
  reset();
  const query = 'recent fresher Backend Developer postings India';
  const text = report(sourceUrl);
  geminiReplies.push(toolCall(query), { text });
  const response = await post({ ...profile, weeksAvailable: 2 });

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { response: text });
  assert.equal(modelRequests.length, 2);
  assert.match(modelRequests[0].systemInstruction.parts[0].text, /Search Tavily before making current market claims/);
  assert.ok(modelRequests[0].tools.some(({ functionDeclarations }) => (
    functionDeclarations?.some(({ name }) => name === searchToolName)
  )));
  const { researchDate, ...sentProfile } = JSON.parse(modelRequests[0].contents[0].parts[0].text);
  assert.match(researchDate, /^\d{4}-\d{2}-\d{2}$/);
  assert.deepEqual(sentProfile, { ...profile, weeksAvailable: 2 });
  assert.equal(searchRequests.length, 1);
  assert.equal(searchRequests[0].query, query);
  assert.equal(searchRequests[0].time_range, 'month');
  assert.ok(JSON.stringify(modelRequests[1].contents).includes(sourceContent));
});

test('empty skills are accepted and the default roadmap is four weeks', async () => {
  reset();
  const beginner = { ...profile, targetRole: 'AI Engineer', currentSkills: [], location: 'Singapore' };
  geminiReplies.push(toolCall('recent entry-level AI Engineer jobs Singapore'), {
    text: 'The results did not provide relevant evidence.\nSources\nNo relevant sources found.',
  });
  const response = await post(beginner);
  assert.equal(response.status, 502);
  assert.match((await response.json()).error, /insufficient relevant evidence/);
  const { researchDate: _, ...sentProfile } = JSON.parse(modelRequests[0].contents[0].parts[0].text);
  assert.deepEqual(sentProfile, { ...beginner, weeksAvailable: 4 });
});

test('frontend, AI beginner and alternate-location profiles reach search and synthesis', async () => {
  for (const [role, location, skills, finding, tasks] of [
    ['Frontend Developer', 'India', ['React'], 'React and accessibility skills appear in the listing.',
      ['Review semantic HTML.', 'Build keyboard navigation.', 'Test React components.', 'Deploy a dashboard.']],
    ['AI Engineer', 'India', [], 'The listing mentions Python and model evaluation.',
      ['Learn basic Python.', 'Prepare a small dataset.', 'Train a baseline model.', 'Measure its accuracy.']],
    ['Backend Developer', 'Singapore', ['Node.js'], 'The listing asks for Node.js and SQL.',
      ['Practise SQL joins.', 'Build a Node.js service.', 'Add integration tests.', 'Deploy the service.']],
  ]) {
    reset();
    const input = { targetRole: role, location, currentSkills: skills, experienceLevel: 'Fresher' };
    const query = `recent entry-level ${role} postings in ${location}`;
    const evidence = `${role} role in ${location}. ${finding}`;
    const listing = `https://careers.example.com/${location.toLowerCase()}/${role.toLowerCase().replaceAll(' ', '-')}`;
    tavilyResults = [{ url: listing, title: role, content: evidence }];
    const text = [
      `Market requirements in ${location}: ${finding} [1]`,
      `Existing strengths: ${skills.join(', ') || 'Build foundations first.'}`,
      'Skill gaps: Prioritize the skills named in the listing.',
      ...tasks.map((task, index) => `Week ${index + 1}: ${task}`),
      'Project: Save the final weekly deliverable as a portfolio example.',
      'Sources', listing,
    ].join('\n');
    geminiReplies.push(toolCall(query), { text });
    const response = await post(input);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { response: text });
    const { researchDate: _, ...sentProfile } = JSON.parse(modelRequests[0].contents[0].parts[0].text);
    assert.deepEqual(sentProfile, { ...input, weeksAvailable: 4 });
    assert.equal(searchRequests[0].query, query);
    assert.ok(JSON.stringify(modelRequests[1].contents).includes(evidence));
  }
});

test('skipped, failed or empty searches and fabricated sources fail closed', async () => {
  for (const scenario of ['skipped', 'failed', 'empty', 'fabricated']) {
    reset();
    searchFailed = scenario === 'failed';
    if (scenario === 'empty') {
      tavilyResults = [];
    }
    if (scenario !== 'skipped') {
      geminiReplies.push(toolCall('recent junior Backend Developer India'));
    }
    geminiReplies.push({ text: report(scenario === 'fabricated' ? 'https://invented.example.com/job' : sourceUrl) });

    const response = await post(profile);
    assert.equal(response.status, 502, scenario);
    assert.match((await response.json()).error, scenario === 'fabricated' ? /unverified sources/ : /insufficient evidence/);
  }
});
