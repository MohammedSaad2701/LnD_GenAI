import express from 'express';
import { createSupportRouter } from '../assignments/01-customer-support/route.js';
import { createInterviewRouter } from '../assignments/02-interview-feedback/route.js';
import { createCareerRouter } from '../assignments/03-career-research/route.js';
import { createHelpdeskRouter } from '../assignments/04-university-helpdesk/route.js';
import { createExpenseRouter } from '../assignments/05-smart-expenses/route.js';
import { createShoppingRouter } from '../assignments/06-shopping-advisor/route.js';

export function createApp(
  generateReply,
  evaluateInterview,
  analyzeCareer,
  answerHelpdeskQuestion,
  answerExpenseQuestion,
  answerShoppingQuestion,
) {
  const app = express();
  app.use(express.json());

  app.use(createSupportRouter(generateReply));
  app.use(createInterviewRouter(evaluateInterview));
  app.use(createCareerRouter(analyzeCareer));
  app.use(createHelpdeskRouter(answerHelpdeskQuestion));
  app.use(createExpenseRouter(answerExpenseQuestion));
  app.use(createShoppingRouter(answerShoppingQuestion));

  app.use((error, _req, res, next) => {
    if (error.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Request body must be valid JSON.' });
    }

    return next(error);
  });

  return app;
}
