# GenAI Assignments

An Express API for customer support, interview feedback, career research, university helpdesk questions, expense analysis, and shopping advice.

## Run locally

Use Node.js 22.12 or later for the LangChain dependencies.

```sh
npm ci
cp -n .env.example .env
```

Set `GEMINI_API_KEY` in `.env`. The template uses `gemini-4-hydrogen`. Set `GEMINI_MODEL` to another text-generation model if needed. [Google Gemini model catalog](https://ai.google.dev/gemini-api/docs/models)

```sh
npm start
```

## Assignments

- [Assignment 01 · AI Customer Support Assistant](assignments/01-customer-support/README.md)
- [Assignment 02 · AI Interview Feedback System](assignments/02-interview-feedback/README.md)
- [Assignment 03 · AI Career Research Assistant](assignments/03-career-research/README.md)
- [Assignment 04 · AI University Helpdesk Agent](assignments/04-university-helpdesk/README.md)
- [Assignment 05 · AI Smart Expense Assistant](assignments/05-smart-expenses/README.md)
- [Assignment 06 · AI Shopping Advisor and Market Comparison Agent](assignments/06-shopping-advisor/README.md)

Run `npm test` from the repository root to test the assignments offline.
See the [submission evidence](submission/README.md) for response screenshots and agent execution logs.
