# Assignment 03 — AI Project Submission Review Dashboard

An independent MERN app for reviewing synthetic project submissions against instructor-defined rubrics. The dashboard stores AI drafts and instructor-approved feedback in MongoDB, with support for multiple drafts per submission.

## Run locally

Use Node.js 22.12+ and a MongoDB replica set. Approval updates a review and its submission in one transaction. A single-node replica set is enough for local development. For a fresh local setup, run these in separate terminals and initialize the replica set once.

```sh
mkdir -p /tmp/project-review-mongo
mongod --dbpath /tmp/project-review-mongo --bind_ip 127.0.0.1 --replSet review-rs
```

```sh
mongosh --eval 'rs.initiate({_id:"review-rs",members:[{_id:0,host:"127.0.0.1:27017"}]})'
```

From this assignment directory, install dependencies and copy the environment template.

```sh
npm ci
cp .env.example .env
```

Set `GEMINI_API_KEY` in `.env`. The template uses the local replica set for `MONGO_URI`. Update the URI if you use a different replica set.

```sh
npm run dev:api
```

In another terminal, run `npm run dev` and open http://localhost:5175. To serve the built dashboard through Express on port 8003, run `npm run build` and then `npm start`.

## Try the workflow

1. Select **New rubric**, then **Load mock rubric** and **Save rubric**.
2. Select **New submission**, then **Load synthetic example** and **Save submission**. The example contains a blank-name check and a summary claim about browser validation. It contains no verification test.
3. Select **Generate AI draft**. Look for an observation tied to the blank-name guard, an explicit evidence gap for verification, and a suggestion to supply a sample request or test. To exercise the summary-only case, clear the code field on a new synthetic submission.
4. Edit **Instructor feedback** and select **Approve feedback**. The submission becomes reviewed, and the approved card retains the original AI draft.
5. Select **Generate another draft** to compare feedback for the same submission. Refresh the page to verify both reviews persist.

Rubric instructions are sent in the system message. The submission is serialized as JSON in a separate user message and treated as untrusted evidence. Gemini receives no execution or repository tools. The draft prompt asks for criterion-level observations, missing evidence, and improvements. MongoDB state changes are owned by the Express API. The model can suggest feedback, and only the explicit approval endpoint can mark a review approved and update the submission.

## API

| Method | Path | Success |
| --- | --- | --- |
| POST | `/api/rubrics` | 201, saved rubric |
| GET | `/api/rubrics` | 200, saved rubrics |
| POST | `/api/submissions` | 201, pending submission |
| GET | `/api/submissions` | 200, saved submissions |
| POST | `/api/submissions/:id/reviews` | 201, AI draft |
| GET | `/api/submissions/:id/reviews` | 200, review history |
| PATCH | `/api/reviews/:id/approve` | 200, approved review |

Send `{"finalFeedback":"Instructor-approved feedback"}` to approve a review. Invalid IDs or input return 400, missing records return 404, repeated approval returns 409, and unusable model responses return 502 without creating a review. Unexpected server errors return 500.

## Verify

`npm test` checks prompt separation and provider failure handling using a stub. Set `TEST_MONGO_URI` to a local replica set to also run the HTTP integration test against a disposable database. It covers validation, persistence, concurrent approval, and the comparison draft.

```sh
TEST_MONGO_URI='mongodb://127.0.0.1:27017/?replicaSet=review-rs' npm test
```

[Back to Week 2 index](../README.md)
