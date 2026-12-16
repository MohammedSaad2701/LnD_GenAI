import { Router } from 'express';
import { isNonEmptyString } from '../../src/validation.js';

export function createShoppingRouter(answerShoppingQuestion) {
  const router = Router();

  router.post('/shopping/chat', async (req, res) => {
    const { prompt } = req.body ?? {};
    if (!isNonEmptyString(prompt)) {
      return res.status(400).json({ error: 'prompt must be a non-empty string.' });
    }

    try {
      const response = await answerShoppingQuestion(prompt.trim());
      return res.json({ response });
    } catch {
      return res.status(502).json({ error: 'Unable to complete the shopping request with verified information.' });
    }
  });

  return router;
}
