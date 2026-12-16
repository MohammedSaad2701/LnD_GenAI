import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateStudyBudget } from '../services/study-budget.js';

const now = new Date('2026-12-16T23:30:00Z');

function budget(deadline, hoursPerDay = 1.5) {
  return calculateStudyBudget({ deadline: new Date(deadline), hoursPerDay }, now);
}

test('study budgets include the current and final UTC calendar days', () => {
  assert.deepEqual(budget('2026-12-20T00:00:00Z'), { days: 5, availableHours: 7.5 });
  assert.deepEqual(budget('2026-12-16T00:01:00Z'), { days: 1, availableHours: 1.5 });
  assert.deepEqual(budget('2027-01-14T00:00:00Z'), { days: 30, availableHours: 45 });
});

test('study budgets reject past or overlong windows and malformed goal values', () => {
  assert.throws(() => budget('2026-12-15T23:59:59Z'), /deadline has passed/);
  assert.throws(() => budget('2027-01-15T00:00:00Z'), /30 calendar days/);
  assert.throws(() => budget('invalid'), /valid deadline/);
  for (const hours of [0, -1, Infinity, '1.5']) {
    assert.throws(() => budget('2026-12-20T00:00:00Z', hours), /positive number/);
  }
});
