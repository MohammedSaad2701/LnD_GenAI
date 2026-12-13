import { Router } from 'express';
import { isNonEmptyString } from '../../src/validation.js';
import { CareerResearchError } from './research-error.js';

export function createCareerRouter(analyzeCareer) {
  const router = Router();

  router.post('/career/analyze', async (req, res) => {
    const body = req.body ?? {};
    const profile = {};
    for (const field of ['targetRole', 'experienceLevel', 'location']) {
      if (!isNonEmptyString(body[field])) {
        return res.status(400).json({ error: `${field} must be a non-empty string.` });
      }
      profile[field] = body[field].trim();
    }

    const { currentSkills, weeksAvailable = 4 } = body;
    if (!Array.isArray(currentSkills) || !currentSkills.every(isNonEmptyString)) {
      return res.status(400).json({ error: 'currentSkills must be an array of non-empty strings.' });
    }
    if (!Number.isInteger(weeksAvailable) || weeksAvailable < 1 || weeksAvailable > 12) {
      return res.status(400).json({ error: 'weeksAvailable must be an integer from 1 to 12.' });
    }
    profile.currentSkills = currentSkills.map((skill) => skill.trim());
    profile.weeksAvailable = weeksAvailable;

    try {
      const response = await analyzeCareer(profile);
      return res.json({ response });
    } catch (error) {
      if (error instanceof CareerResearchError) {
        return res.status(error.status).json({ error: error.message });
      }
      return res.status(502).json({ error: 'Unable to complete the career search and analysis.' });
    }
  });

  return router;
}
