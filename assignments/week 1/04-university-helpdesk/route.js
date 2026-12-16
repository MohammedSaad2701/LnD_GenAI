import { Router } from 'express';
import { isNonEmptyString } from '../../src/validation.js';

export function createHelpdeskRouter(answerHelpdeskQuestion) {
  const router = Router();

  router.post('/helpdesk/chat', async (req, res) => {
    const { prompt } = req.body ?? {};
    if (!isNonEmptyString(prompt)) {
      return res.status(400).json({ error: 'prompt must be a non-empty string.' });
    }

    try {
      const response = await answerHelpdeskQuestion(prompt.trim());
      return res.json({ response });
    } catch {
      return res.status(502).json({ error: 'Unable to answer the helpdesk question.' });
    }
  });

  return router;
}
