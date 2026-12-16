import { Router } from 'express';
import { isNonEmptyString } from '../../src/validation.js';

const interviewFields = ['topic', 'difficulty', 'question', 'candidateAnswer'];

export function createInterviewRouter(evaluateInterview) {
  const router = Router();

  router.post('/interview/evaluate', async (req, res) => {
    const body = req.body ?? {};
    const fields = [...interviewFields];
    if (Object.hasOwn(body, 'referenceAnswer')) {
      fields.push('referenceAnswer');
    }

    const input = {};
    for (const field of fields) {
      const value = body[field];
      if (!isNonEmptyString(value)) {
        return res.status(400).json({ error: `${field} must be a non-empty string.` });
      }
      input[field] = value.trim();
    }

    try {
      const response = await evaluateInterview(input);
      return res.json({ response });
    } catch {
      return res.status(502).json({ error: 'Unable to generate interview feedback.' });
    }
  });

  return router;
}
