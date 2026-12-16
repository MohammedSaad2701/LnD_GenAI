import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, before, mock, test } from 'node:test';
import { createApp } from '../../src/app.js';
import { calculateBundle, checkStock, filterProducts, searchProduct } from './catalogue.js';
import { calculateBundleTool, checkStockTool, filterProductsTool, searchProductTool } from './tools.js';

const sourceUrl = 'https://retailer.example.com/vivobook';
const variantCaveat = 'The store catalogue does not specify exact model identifiers or full configurations, so these listings may differ.';
const sourceContent = 'A retailer lists an ASUS Vivobook variant with 16GB RAM at INR 53,000.';
const modelRequests = [];
const modelReplies = [];
const searchRequests = [];
const toolLogs = [];
let searchFails = false;
let server;
let endpoint;

before(async () => {
  process.env.GEMINI_API_KEY = 'offline-gemini-key';
  process.env.GEMINI_MODEL = 'gemini-4-hydrogen';
  process.env.TAVILY_API_KEY = 'offline-tavily-key';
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
    if (url.hostname === 'api.tavily.com') {
      assert.equal(url.pathname, '/search');
      assert.equal(request.headers.get('authorization'), 'Bearer offline-tavily-key');
      searchRequests.push(await request.json());
      if (searchFails) {
        throw new Error('Private search provider error');
      }
      return Response.json({ results: [{ url: sourceUrl, title: 'Vivobook listing', content: sourceContent }] });
    }

    assert.equal(url.hostname, 'generativelanguage.googleapis.com');
    modelRequests.push(await request.json());
    assert.ok(modelReplies.length, 'Unexpected Gemini request');
    const reply = modelReplies.shift();
    return reply instanceof Response ? reply : Response.json({
      candidates: [{ content: { role: 'model', parts: reply }, finishReason: 'STOP' }],
    });
  });

  const { answerShoppingQuestion } = await import('./model.js');
  server = createApp(undefined, undefined, undefined, undefined, undefined, answerShoppingQuestion).listen(0, '127.0.0.1');
  await once(server, 'listening');
  endpoint = `http://127.0.0.1:${server.address().port}/shopping/chat`;
});

after(() => {
  server?.close();
  mock.restoreAll();
});

function post(prompt) {
  return fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt }),
  });
}

function call(name, args) {
  return { functionCall: { name, args } };
}

function toolResults(request) {
  return request.contents.flatMap(({ parts }) => parts)
    .filter(({ functionResponse }) => functionResponse)
    .map(({ functionResponse }) => JSON.parse(functionResponse.response.result));
}

function comparison(url = sourceUrl, caveat = variantCaveat) {
  return [
    'Store catalogue: ASUS Vivobook costs INR 55,000.',
    'External market',
    'A retailer lists one Vivobook variant at INR 53,000.',
    caveat,
    'Sources',
    url,
  ].join('\n');
}

test('catalogue operations normalize names and enforce inclusive price, RAM and stock rules', () => {
  assert.equal(searchProduct(' MacBook   AIR ').price, 90000);
  assert.equal(searchProduct('vivobook').id, 2);
  assert.equal(searchProduct('unknown'), null);
  assert.equal(checkStock('Dell Inspiron').available, false);
  assert.equal(checkStock('unknown').found, false);
  assert.deepEqual(filterProducts({ category: 'Laptops', maxPrice: 60000 }).map(({ id }) => id), [1, 2, 4]);
  assert.deepEqual(filterProducts({ category: 'laptop', maxPrice: 60000, minRamGB: 16 }).map(({ id }) => id), [2, 4]);
  assert.deepEqual(filterProducts({ category: 'accessories', minRamGB: 1 }), []);
  assert.deepEqual(filterProducts({ category: 'laptop', maxPrice: 0 }), []);
});

test('bundle calculation checks combined price, aggregate stock and missing products', () => {
  const items = [
    { productName: 'ASUS Vivobook', quantity: 1 },
    { productName: 'Logitech Mouse', quantity: 1 },
    { productName: 'Mechanical Keyboard', quantity: 1 },
  ];
  const eligible = calculateBundle({ items, maxPrice: 60000 });
  assert.equal(eligible.total, 60000);
  assert.equal(eligible.withinBudget, true);
  assert.equal(eligible.available, true);

  const overStock = calculateBundle({
    items: [{ productName: 'Logitech Mouse', quantity: 15 }, { productName: 'mouse', quantity: 6 }],
    maxPrice: 60000,
  });
  assert.equal(overStock.items[0].quantity, 21);
  assert.equal(overStock.available, false);
  assert.equal(calculateBundle({ items, maxPrice: 59999 }).withinBudget, false);
  const missing = calculateBundle({ items: [...items, { productName: 'Monitor', quantity: 1 }], maxPrice: 60000 });
  assert.equal(missing.total, null);
  assert.equal(missing.withinBudget, null);
  assert.deepEqual(missing.unmatched, ['Monitor']);
});

test('tool schemas reject invalid arguments before execution', async () => {
  await assert.rejects(searchProductTool.invoke({ productName: '   ' }), /schema/i);
  await assert.rejects(checkStockTool.invoke({ productName: 7 }), /schema/i);
  await assert.rejects(filterProductsTool.invoke({ category: 'laptop', maxPrice: -1 }), /schema/i);
  await assert.rejects(filterProductsTool.invoke({ category: 'laptop', minRamGB: 0 }), /schema/i);
  await assert.rejects(calculateBundleTool.invoke({ items: [{ productName: 'mouse', quantity: 0 }] }), /schema/i);
  assert.equal(toolLogs.length, 0);
});

test('blank and invalid prompts return HTTP 400 without invoking Gemini', async () => {
  for (const value of [undefined, null, 1, ' ', []]) {
    const response = await post(value);
    assert.equal(response.status, 400);
  }
  assert.equal(modelRequests.length, 0);
});

test('store-only questions and a general question do not use web search', async () => {
  const cases = [
    ['Price of MacBook Air?', call('search_product', { productName: 'MacBook Air' }),
      'The MacBook Air costs INR 90,000.', ['90000']],
    ['Laptops under or equal to INR 60,000?', call('filter_products', { category: 'laptop', maxPrice: 60000 }),
      'Lenovo IdeaPad and ASUS Vivobook are in stock. Dell Inspiron costs INR 60,000 and is out of stock.',
      ['Lenovo IdeaPad', 'ASUS Vivobook', 'Dell Inspiron', '"stock":0']],
    ['Is Dell Inspiron available?', call('check_stock', { productName: 'Dell Inspiron' }),
      'The Dell Inspiron is out of stock.', ['"available":false']],
    ['Recommend an available 16GB laptop within INR 60,000',
      call('filter_products', { category: 'laptop', maxPrice: 60000, minRamGB: 16 }),
      'The ASUS Vivobook is in stock, has 16GB RAM and costs INR 55,000.', ['ASUS Vivobook', '16GB', '55000']],
    ['What is an operating system?', undefined, 'An operating system manages hardware and provides services for applications.', []],
  ];
  for (const [prompt, lookup, text, values] of cases) {
    const start = modelRequests.length;
    if (lookup) {
      modelReplies.push([lookup]);
    }
    modelReplies.push([{ text }]);
    const response = await post(prompt);
    assert.equal(response.status, 200, prompt);
    assert.deepEqual(await response.json(), { response: text });
    assert.equal(modelRequests.length - start, lookup ? 2 : 1);
    for (const value of values) {
      assert.ok(JSON.stringify(toolResults(modelRequests.at(-1))).includes(value), value);
    }
    assert.deepEqual(toolLogs.splice(0).map(([, { name }]) => name), lookup ? [lookup.functionCall.name] : []);
  }
  assert.equal(searchRequests.length, 0);
});

test('the agent can look up two categories and quote one bundle within the shared budget', async () => {
  modelReplies.push(
    [call('filter_products', { category: 'laptop', maxPrice: 60000 }), call('filter_products', { category: 'accessories' })],
    [call('calculate_bundle', { items: [
      { productName: 'ASUS Vivobook', quantity: 1 },
      { productName: 'Logitech Mouse', quantity: 1 },
    ], maxPrice: 60000 })],
    [{ text: 'An ASUS Vivobook and Logitech Mouse cost INR 56,500 together and are in stock.' }],
  );
  const response = await post('Laptop and accessories within INR 60,000');
  assert.equal(response.status, 200);
  assert.match((await response.json()).response, /56,500/);
  assert.equal(toolResults(modelRequests.at(-1)).at(-1).total, 56500);
  assert.equal(searchRequests.length, 0);
  assert.deepEqual(toolLogs.splice(0).map(([, { name }]) => name), ['filter_products', 'filter_products', 'calculate_bundle']);
});

test('external comparisons deliver retrieved URLs and disclose configuration uncertainty', async () => {
  const query = 'ASUS Vivobook 16GB India current listed price';
  modelReplies.push(
    [call('search_product', { productName: 'ASUS Vivobook' }), call('tavily_search', { query })],
    [{ text: comparison() }],
  );
  const response = await post('Compare ASUS Vivobook with online prices');
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { response: comparison() });
  assert.equal(searchRequests.at(-1).query, query);
  const toolEvidence = JSON.stringify(modelRequests.at(-1).contents);
  assert.ok(toolEvidence.includes(sourceContent));
  assert.ok(toolEvidence.includes('55000'));
  assert.ok(toolLogs.some(([, { name }]) => name === 'tavily_search'));
});

test('current market research can use Tavily without claiming a store comparison', async () => {
  const query = 'current ASUS Vivobook listings India';
  const text = `External market\n${sourceContent}\nSources\n${sourceUrl}`;
  modelReplies.push([call('tavily_search', { query })], [{ text }]);
  const response = await post('What are current online listings for an ASUS Vivobook in India?');
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { response: text });
  assert.equal(searchRequests.at(-1).query, query);
});

test('without Tavily credentials the agent can still use catalogue tools', async () => {
  const previousKey = process.env.TAVILY_API_KEY;
  process.env.TAVILY_API_KEY = '';
  try {
    const { answerShoppingQuestion } = await import('./model.js?without-tavily');
    const firstRequest = modelRequests.length;
    const text = 'The MacBook Air costs INR 90,000.';
    modelReplies.push([call('search_product', { productName: 'MacBook Air' })], [{ text }]);
    assert.equal(await answerShoppingQuestion('Price of MacBook Air?'), text);
    const catalogueDeclarations = modelRequests[firstRequest].tools.flatMap(({ functionDeclarations }) => functionDeclarations);
    assert.ok(catalogueDeclarations.some(({ name }) => name === 'search_product'));
    assert.ok(!catalogueDeclarations.some(({ name }) => name === 'tavily_search'));
    assert.match(modelRequests[firstRequest].systemInstruction.parts[0].text, /External search is currently unavailable/);
  } finally {
    process.env.TAVILY_API_KEY = previousKey;
  }
});

test('rejects unverified links, missing variant disclosure, search failure and model failure', async () => {
  for (const [text, useSearch, failSearch] of [
    [comparison('https://guessed.example.com/product'), true, false],
    [comparison(sourceUrl, ''), true, false],
    [comparison(), false, false],
    [comparison(), true, true],
  ]) {
    searchFails = failSearch;
    if (useSearch) {
      modelReplies.push([
        call('search_product', { productName: 'ASUS Vivobook' }),
        call('tavily_search', { query: 'ASUS Vivobook India price' }),
      ]);
    }
    modelReplies.push([{ text }]);
    const response = await post('Compare ASUS Vivobook with online prices');
    assert.equal(response.status, 502);
    assert.deepEqual(await response.json(), { error: 'Unable to complete the shopping request with verified information.' });
  }
  modelReplies.push(Response.json({ error: { message: 'Private upstream error' } }, { status: 403 }));
  const failed = await post('What is an operating system?');
  assert.equal(failed.status, 502);
  assert.deepEqual(await failed.json(), { error: 'Unable to complete the shopping request with verified information.' });
});
