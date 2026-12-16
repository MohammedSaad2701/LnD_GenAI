import { Router } from 'express';
import { isNonEmptyString } from '../../src/validation.js';

const tones = new Set(['professional', 'friendly', 'apologetic']);

export function createSupportRouter(generateReply) {
  const router = Router();

  router.post('/support/reply', async (req, res) => {
    const { customerName, complaint, tone } = req.body ?? {};

    for (const [field, value] of Object.entries({ customerName, complaint, tone })) {
      if (!isNonEmptyString(value)) {
        return res.status(400).json({ error: `${field} must be a non-empty string.` });
      }
    }

    const requestedTone = tone.trim();
    if (!tones.has(requestedTone)) {
      return res.status(400).json({ error: 'tone must be professional, friendly or apologetic.' });
    }

    try {
      const response = (await generateReply({
        customerName: customerName.trim(),
        complaint: complaint.trim(),
        tone: requestedTone,
      }))?.trim();

      if (!response) {
        throw new Error('Gemini returned no text.');
      }
      return res.json({ response });
    } catch {
      return res.status(502).json({ error: 'Unable to generate a support reply.' });
    }
  });

  return router;
}
