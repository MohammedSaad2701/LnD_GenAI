import { tool } from 'langchain';
import { z } from 'zod';
import { budgetStatus, categoryExpenses, currency, expenseBreakdown, toPaise, totalExpenses } from './expenses.js';

const categorySchema = z.string().trim().min(1).toLowerCase().describe('The expense category name.');
const amountSchema = z.number().positive().refine((amount) => (
  Number.isSafeInteger(toPaise(amount)) && toPaise(amount) / 100 === amount
), 'Amounts must be representable in whole paise.');

export const expenseSchema = z.strictObject({
  category: categorySchema,
  amount: amountSchema.describe('A positive amount in INR.'),
});

function createExpenseTool(name, description, schema, calculate) {
  return tool((input, config) => {
    console.info('Expense tool executed', { name, input });
    return calculate(input, config?.context?.session);
  }, { name, description, schema });
}

export const getTotalExpenses = createExpenseTool(
  'get_total_expenses',
  'Get total recorded spending for the simulated month in INR.',
  z.strictObject({}),
  (_input, session) => ({ currency, total: totalExpenses(session?.records) }),
);

export const getCategoryExpenses = createExpenseTool(
  'get_category_expenses',
  'Get the spending for one category. The found flag indicates whether the category has a recorded expense.',
  z.strictObject({ category: categorySchema }),
  ({ category }, session) => ({ currency, ...categoryExpenses(category, session?.records) }),
);

export const getExpenseBreakdown = createExpenseTool(
  'get_expense_breakdown',
  'Get spending grouped by category and the categories tied for highest spending. Use it for spending patterns and suggestions.',
  z.strictObject({}),
  (_input, session) => ({ currency, ...expenseBreakdown(session?.records) }),
);

export const getBudgetStatus = createExpenseTool(
  'get_budget_status',
  'Get the budget, spending and remaining balance. Include proposedAmount for an exact affordability check without recording an expense.',
  z.strictObject({ proposedAmount: amountSchema.optional().describe('A hypothetical additional expense in INR.') }),
  ({ proposedAmount }, session) => ({ currency, ...budgetStatus(proposedAmount, session?.records) }),
);

export const addExpense = createExpenseTool(
  'add_expense',
  'Stage one expense for this request using the exact category and amount separately authorized by the user. In-memory records reset on restart.',
  expenseSchema,
  (expense, session) => session?.stageExpense(expense) ??
    { status: 'denied', reason: 'This expense requires explicit authorization.' },
);
