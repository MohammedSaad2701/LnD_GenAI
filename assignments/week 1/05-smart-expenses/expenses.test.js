import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, before, mock, test } from 'node:test';
import { createApp } from '../../src/app.js';
import { budgetStatus, categoryExpenses, expenseBreakdown, totalExpenses } from './expenses.js';
import { addExpense, getBudgetStatus, getCategoryExpenses, getExpenseBreakdown, getTotalExpenses } from './tools.js';

const modelRequests = [];
const modelReplies = [];
const toolLogs = [];
let server;
let endpoint;

before(async () => {
  process.env.GEMINI_API_KEY = 'offline-gemini-key';
  process.env.GEMINI_MODEL = 'gemini-4-hydrogen';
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
    modelRequests.push(await request.json());
    assert.ok(modelReplies.length, 'Unexpected Gemini request');
    const reply = modelReplies.shift();
    return reply instanceof Response ? reply : Response.json({
      candidates: [{ content: { role: 'model', parts: reply }, finishReason: 'STOP' }],
    });
  });

  const { answerExpenseQuestion } = await import('./model.js');
  server = createApp(undefined, undefined, undefined, undefined, answerExpenseQuestion).listen(0, '127.0.0.1');
  await once(server, 'listening');
  endpoint = `http://127.0.0.1:${server.address().port}/expenses/chat`;
});

after(() => {
  server?.close();
  mock.restoreAll();
});

function call(name, args = {}) {
  return { functionCall: { name, args } };
}

function post(prompt, authorizedExpense) {
  return fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, authorizedExpense }),
  });
}

test('JavaScript calculations match the reference data and handle empty and over-budget data', () => {
  assert.equal(totalExpenses(), 13500);
  assert.equal(totalExpenses([]), 0);
  assert.equal(totalExpenses([{ amount: 0.10 }, { amount: 0.20 }]), 0.30);
  assert.deepEqual(categoryExpenses('  FoOd '), { category: 'food', found: true, amount: 2200 });
  assert.deepEqual(categoryExpenses('rent'), { category: 'rent', found: false, amount: 0 });
  assert.deepEqual(expenseBreakdown(), {
    categories: [
      { category: 'shopping', amount: 5500 },
      { category: 'food', amount: 2200 },
      { category: 'entertainment', amount: 2200 },
      { category: 'travel', amount: 1800 },
      { category: 'utilities', amount: 1800 },
    ],
    highestCategories: [{ category: 'shopping', amount: 5500 }],
  });
  assert.deepEqual(expenseBreakdown([]), { categories: [], highestCategories: [] });
  assert.deepEqual(budgetStatus(8000), {
    budget: 20000, total: 13500, remaining: 6500, proposedAmount: 8000,
    projectedRemaining: -1500, projectedOverBudgetBy: 1500, withinBudget: false,
  });
  assert.equal(budgetStatus(undefined, [{ amount: 22000 }]).remaining, -2000);
});

test('each tool runs independently and validates its input', async () => {
  assert.deepEqual(await getTotalExpenses.invoke({}), { currency: 'INR', total: 13500 });
  assert.equal((await getCategoryExpenses.invoke({ category: ' FOOD ' })).amount, 2200);
  assert.equal((await getExpenseBreakdown.invoke({})).highestCategories[0].category, 'shopping');
  assert.equal((await getBudgetStatus.invoke({ proposedAmount: 8000 })).projectedOverBudgetBy, 1500);
  assert.equal((await addExpense.invoke({ category: 'food', amount: 25 })).status, 'denied');
  await assert.rejects(getTotalExpenses.invoke({ extra: true }), /schema/i);
  await assert.rejects(getCategoryExpenses.invoke({ category: 123 }), /schema/i);
  await assert.rejects(getBudgetStatus.invoke({ proposedAmount: -1 }), /schema/i);
  await assert.rejects(addExpense.invoke({ category: 'food', amount: 1.005 }), /schema/i);
  assert.equal(totalExpenses(), 13500);
  assert.equal(toolLogs.splice(0).length, 5);
});

test('invalid API requests return HTTP 400 without calling Gemini', async () => {
  for (const [prompt, auth] of [
    [undefined], ['  '], [4], ['add', { category: 'Food', amount: 0 }],
    ['add', { category: 'Food', amount: '30' }], ['add', { category: ' ', amount: 30 }],
  ]) {
    assert.equal((await post(prompt, auth)).status, 400);
  }
  assert.equal(modelRequests.length, 0);
});

test('the agent receives real calculation results for individual and combined questions', async () => {
  const cases = [
    ['How much have I spent?', [call('get_total_expenses')], 'You spent INR 13,500.', ['13500']],
    ['What did I spend on food?', [call('get_category_expenses', { category: 'food' })], 'Food cost INR 2,200.', ['2200']],
    ['Which category is highest?', [call('get_expense_breakdown')], 'Shopping is highest at INR 5,500.', ['shopping', '5500']],
    ['What budget remains?', [call('get_budget_status')], 'INR 6,500 remains.', ['6500']],
    ['Can I spend another INR 8,000?', [call('get_budget_status', { proposedAmount: 8000 })],
      'That would exceed the budget by INR 1,500.', ['1500']],
    ['How can I reduce expenses?', [call('get_expense_breakdown')],
      'Review discretionary shopping first. Shopping totals INR 5,500.', ['shopping', '5500']],
    ['What did I spend on rent?', [call('get_category_expenses', { category: 'rent' })], 'No rent expenses were recorded.', ['rent', 'false']],
    ['What is my biggest category and remaining budget?', [call('get_expense_breakdown'), call('get_budget_status')],
      'Shopping is highest at INR 5,500. INR 6,500 remains.', ['5500', '6500']],
  ];

  for (const [prompt, calls, text, expected] of cases) {
    const firstRequest = modelRequests.length;
    modelReplies.push(calls, [{ text }]);
    const response = await post(prompt);
    assert.equal(response.status, 200, prompt);
    assert.deepEqual(await response.json(), { response: text });
    const [initial, afterTools] = modelRequests.slice(firstRequest);
    assert.equal(JSON.parse(initial.contents[0].parts[0].text).prompt, prompt);
    const results = afterTools.contents.flatMap(({ parts }) => parts).filter(({ functionResponse }) => functionResponse);
    assert.equal(results.length, calls.length);
    for (const value of expected) {
      assert.ok(JSON.stringify(results).includes(value), value);
    }
    assert.deepEqual(toolLogs.splice(0).map(([, { name }]) => name).sort(),
      calls.map(({ functionCall }) => functionCall.name).sort());
  }
  assert.equal(totalExpenses(), 13500);
});

test('updates require exact authorization and commit once after a successful answer', async () => {
  const expense = { category: 'food', amount: 25.50 };
  const callAdd = call('add_expense', expense);

  for (const auth of [undefined, { ...expense, amount: 20 }, { ...expense, category: 'travel' }]) {
    modelReplies.push([callAdd], [{ text: 'Recorded expense.' }]);
    const response = await post('Add the food expense.', auth);
    assert.equal(response.status, 200);
    assert.match((await response.json()).response, /^No expense was recorded/);
    assert.equal(totalExpenses(), 13500);
  }

  modelReplies.push([callAdd], [{ text: ' ' }]);
  assert.equal((await post('Add the food expense.', expense)).status, 502);
  assert.equal(totalExpenses(), 13500);

  const text = 'Recorded INR 25.50 for food. In-memory records reset on restart.';
  modelReplies.push([callAdd, callAdd], [call('get_total_expenses')], [{ text }]);
  const response = await post('Add the food expense and check my total.', expense);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { response: text });
  assert.ok(JSON.stringify(modelRequests.at(-1)).includes('13525.5'));
  assert.equal(totalExpenses(), 13525.50);
});

test('skipped lookups and provider failures do not return guessed figures', async () => {
  modelReplies.push(
    [{ text: 'You have spent INR 62,000.' }],
    Response.json({ error: { message: 'Private upstream error' } }, { status: 403 }),
  );
  assert.deepEqual(await (await post('How much did I spend?')).json(), {
    response: 'I could not verify an answer from the expense records.',
  });
  const failed = await post('How much did I spend?');
  assert.equal(failed.status, 502);
  assert.deepEqual(await failed.json(), { error: 'Unable to answer the expense question.' });
});
