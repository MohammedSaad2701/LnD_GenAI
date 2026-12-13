import { createApp } from './app.js';
import { generateReply } from '../assignments/01-customer-support/model.js';
import { evaluateInterview } from '../assignments/02-interview-feedback/model.js';
import { analyzeCareer } from '../assignments/03-career-research/model.js';
import { answerHelpdeskQuestion } from '../assignments/04-university-helpdesk/model.js';
import { answerExpenseQuestion } from '../assignments/05-smart-expenses/model.js';
import { answerShoppingQuestion } from '../assignments/06-shopping-advisor/model.js';

const port = Number(process.env.PORT || 3000);

const app = createApp(
  generateReply,
  evaluateInterview,
  analyzeCareer,
  answerHelpdeskQuestion,
  answerExpenseQuestion,
  answerShoppingQuestion,
);

app.listen(port, () => {
  console.log(`API listening on port ${port}`);
});
