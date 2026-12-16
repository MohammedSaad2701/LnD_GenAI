import { Router } from 'express';
import { isNonEmptyString } from '../../src/validation.js';
import { expenseSchema } from './tools.js';

export function createExpenseRouter(answerExpenseQuestion) {
  const router = Router();

  router.post('/expenses/chat', async (req, res) => {
    const { prompt, authorizedExpense } = req.body ?? {};
    if (!isNonEmptyString(prompt)) {
      return res.status(400).json({ error: 'prompt must be a non-empty string.' });
    }

    const authorization = expenseSchema.optional().safeParse(authorizedExpense);
    if (!authorization.success) {
      return res.status(400).json({ error: 'authorizedExpense must include a non-empty category and a positive INR amount in whole paise.' });
    }

    try {
      const response = await answerExpenseQuestion(prompt.trim(), authorization.data);
      return res.json({ response });
    } catch {
      return res.status(502).json({ error: 'Unable to answer the expense question.' });
    }
  });

  return router;
}
