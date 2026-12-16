# Assignment 02 — AI Interview Preparation Workspace

**Difficulty** Medium  
**Estimated effort** 90–120 minutes  
**Project** Independent MERN mini-app

Create an interview profile, generate role-specific practice questions, and review an answer using a conceptual or coding rubric. Open **Feedback history** to revisit saved reviews for the selected profile. This is a local workspace with a shared collection of profiles and reviews.

## Run locally

From this assignment folder, with Node.js 22.12 or later and a running MongoDB instance:

```sh
npm ci
cp -n .env.example .env
```

Set `MONGO_URI` and `GEMINI_API_KEY` in `.env`. The example uses `gemini-3.5-flash-lite`. You can choose another Gemini text model with `GEMINI_MODEL`. [Gemini model catalog](https://ai.google.dev/gemini-api/docs/models)

```sh
npm run seed
npm run dev:api
```

The seed adds synthetic Intermediate and Advanced Frontend Developer profiles covering JavaScript, React, and Browser APIs. In a second terminal, run `npm run dev` and open `http://localhost:5174`. For a single server, run `npm run build` followed by `npm start` and open `http://127.0.0.1:8002`.

## API

| Method and path | Request | Success |
| --- | --- | --- |
| `POST /api/profiles` | `role`, `experienceLevel`, and a nonempty array of `topics` | 201 with the saved InterviewProfile |
| `GET /api/profiles` |  | 200 with saved profiles |
| `POST /api/practice/generate` | `profileId` and integer `questionCount` from 1 to 10 | 201 with the saved PracticeSet and numbered plain-text `questionsText` |
| `POST /api/practice/review` | `profileId`, `question`, `answer`, and optional `rubric` | 201 with the saved AnswerReview and `feedback` |
| `GET /api/profiles/:id/reviews` | Profile ID in the path | 200 with that profile's reviews, newest first |

Experience levels are `Beginner`, `Intermediate`, and `Advanced`. The `conceptual` rubric is the default and evaluates definitions, mechanisms, and explanation. The `coding` rubric gives more weight to implementation choices, edge cases, and complexity when relevant. Both evaluate correctness, missing concepts, reasoning, and one actionable improvement.

The API returns HTTP 400 for invalid inputs, 404 for missing profiles, 502 for provider errors or unusable output, and 500 for database errors. Each model call reads the current profile from MongoDB. Question sets and feedback are persisted after a successful response. Saving feedback creates a record for the user to revisit. A later evaluation receives its own saved profile, question, and answer without prior review history.

## Verify

Run `npm test` for validation and prompt tests. Set `TEST_MONGO_URI` to a local MongoDB server to include the API tests. They seed and clean up a separate database and verify persistence, difficulty context, failure handling, review isolation, and correct, partial, incorrect, and instruction-like answers with simulated model replies.

For a live check, generate five Frontend Developer questions, select a question or enter “Explain closures,” and evaluate answers at different levels of accuracy. Refresh **Feedback history** to check that the review is still visible.

[Back to Week 2](../README.md)
