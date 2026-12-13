const expenses = [
  { id: 1, category: 'food', amount: 450 },
  { id: 2, category: 'travel', amount: 1200 },
  { id: 3, category: 'shopping', amount: 2500 },
  { id: 4, category: 'food', amount: 800 },
  { id: 5, category: 'entertainment', amount: 1500 },
  { id: 6, category: 'travel', amount: 600 },
  { id: 7, category: 'food', amount: 950 },
  { id: 8, category: 'shopping', amount: 3000 },
  { id: 9, category: 'utilities', amount: 1800 },
  { id: 10, category: 'entertainment', amount: 700 },
];
const monthlyBudget = 20000;

export const currency = 'INR';

export function toPaise(amount) {
  return Math.round(amount * 100);
}

function totalPaise(records) {
  return records.reduce((total, expense) => total + toPaise(expense.amount), 0);
}

export function totalExpenses(records = expenses) {
  return totalPaise(records) / 100;
}

export function categoryExpenses(category, records = expenses) {
  const key = category.trim().toLowerCase();
  const matches = records.filter((expense) => expense.category === key);
  return { category: key, found: matches.length > 0, amount: totalExpenses(matches) };
}

export function expenseBreakdown(records = expenses) {
  const totals = new Map();
  for (const { category, amount } of records) {
    totals.set(category, (totals.get(category) ?? 0) + toPaise(amount));
  }
  const categories = Array.from(totals, ([category, paise]) => ({ category, amount: paise / 100 }))
    .sort((first, second) => second.amount - first.amount);
  const highestCategories = categories.filter(({ amount }) => amount === categories[0]?.amount);
  return { categories, highestCategories };
}

export function budgetStatus(proposedAmount, records = expenses) {
  const spent = totalPaise(records);
  const remaining = toPaise(monthlyBudget) - spent;
  const status = { budget: monthlyBudget, total: spent / 100, remaining: remaining / 100 };

  if (proposedAmount !== undefined) {
    const projectedRemaining = remaining - toPaise(proposedAmount);
    if (!Number.isSafeInteger(projectedRemaining)) {
      throw new RangeError('The projected balance exceeds the supported amount range.');
    }
    status.proposedAmount = proposedAmount;
    status.projectedRemaining = projectedRemaining / 100;
    status.projectedOverBudgetBy = Math.max(0, -projectedRemaining) / 100;
    status.withinBudget = projectedRemaining >= 0;
  }
  return status;
}

export function createExpenseSession(authorizedExpense) {
  const records = [...expenses];
  let pending;

  return {
    records,
    get pending() {
      return pending;
    },
    stageExpense(expense) {
      if (pending) {
        return { status: 'denied', reason: 'One expense is already staged for this request.' };
      }
      if (expense.amount !== authorizedExpense?.amount || expense.category !== authorizedExpense?.category) {
        return { status: 'denied', reason: 'This expense requires explicit authorization for its exact category and amount.' };
      }
      if (!Number.isSafeInteger(totalPaise(records) + toPaise(expense.amount))) {
        return { status: 'denied', reason: 'The total would exceed the supported amount range.' };
      }
      pending = expense;
      records.push(expense);
      return { status: 'staged', expense, currency, persistence: 'In-memory records reset on restart.' };
    },
    commit() {
      if (pending) {
        if (!Number.isSafeInteger(totalPaise(expenses) + toPaise(pending.amount))) {
          throw new Error('The total would exceed the supported amount range.');
        }
        expenses.push({ ...pending, id: expenses.at(-1).id + 1 });
        pending = undefined;
      }
    },
  };
}
