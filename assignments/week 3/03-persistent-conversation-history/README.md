# Assignment 03 — Persistent AI Conversation History

**Difficulty:** Medium–Hard | **Estimated effort:** 2 hours | **Project:** Continuation of Assignment 01

This tutor saves successful conversations in MongoDB so students can reopen a thread by ID after a restart. It reuses Assignment 01's tutor prompt and LangChain message assembly.

## Run locally

Use Node.js 22.12 or later and a MongoDB replica set. Reuse an existing replica-set deployment by pointing `MONGO_URI` at its local or dedicated test database. For a fresh single-node replica set, start MongoDB in one terminal and initialize it once in another.

```sh
mkdir -p /tmp/persistent-tutor-mongo
mongod --dbpath /tmp/persistent-tutor-mongo --bind_ip 127.0.0.1 --replSet tutor-rs
```

```sh
mongosh --eval 'rs.initiate({_id:"tutor-rs",members:[{_id:0,host:"127.0.0.1:27017"}]})'
```

Run the following from the assignment directory.

```sh
npm ci
cp -n .env.example .env
```

Set `GEMINI_API_KEY` and, if necessary, update `MONGO_URI` in `.env`. Run `npm start`. The server listens on `127.0.0.1:8085` by default.

## API contract

| Method and path | Request | Success |
| --- | --- | --- |
| `POST /api/tutor/chat` | `{"conversationId":"chat-1","prompt":"Explain closures simply."}` | HTTP 200 with `conversationId` and `response` |
| `GET /api/conversations` |  | HTTP 200 with an array of `{id, title, updatedAt}`, newest activity first |
| `GET /api/conversations/:id/messages` | Conversation ID in the path | HTTP 200 with `{"conversationId":"chat-1","messages":[{"role":"user","content":"..."}]}` |

IDs accept 1–64 ASCII letters, digits, underscores, or hyphens. Prompts must be nonblank and at most 4,000 characters. Invalid input returns 400, an unknown ID in message retrieval returns 404, failed or empty provider replies return 502, and database failures return 500.

### Try a follow-up

```sh
curl -sS http://127.0.0.1:8085/api/tutor/chat \
  -H 'Content-Type: application/json' \
  -d '{"conversationId":"chat-1","prompt":"My preferred language is JavaScript."}'

curl -sS http://127.0.0.1:8085/api/conversations
curl -sS http://127.0.0.1:8085/api/conversations/chat-1/messages
```

Restart the tutor and send “Which language do I prefer?” with the same ID. Repeat with a new ID to exercise isolation.

## How the history is stored

`Conversation` uses a string ID and timestamps. The upsert sets the title from the first successful prompt, truncated to 100 characters. `Message` uses an ObjectId and stores the string conversation reference, role, content, and timestamps. Mongoose's reference declares the relationship. MongoDB does not enforce referential integrity for it.

The chat endpoint reads matching messages as lean objects, projects role and content, and sorts by `createdAt` and then `_id`. The model generates the reply from that history and the current prompt. The two GET endpoints query MongoDB directly.

After generation succeeds, the metadata upsert and both message writes run in one database transaction. A failure between the writes rolls back the upsert and any partial turn. The Gemini call happens before the transaction, so a save failure can occur after the provider has done its work. The API returns success only after the database commit.

Concurrent requests can generate replies from the same earlier history. The server does not serialize model calls or deduplicate retried submissions. The full history is read on each request and can grow without bounds. Conversation IDs do not prove ownership. Use synthetic data on the loopback-only server.

## Acceptance checks

| Scenario | Expected behaviour |
| --- | --- |
| First successful turn for a fresh ID | One conversation and two message documents |
| Second turn for the same ID | Original title and creation time; four message documents |
| Restart and reuse the ID | Stored messages inform the follow-up |
| Use a different ID | Earlier chats are excluded from model input |
| List conversations | Correct titles, ordered by latest activity |
| Fetch existing or unknown messages | Chronological history or HTTP 404 |
| Provider failure | HTTP 502 with no new turn |
| Database disconnect or partial write failure | HTTP 500 with no reported success |

Run the integration test against a local MongoDB replica set. It creates and drops its own disposable database and uses synthetic model replies.

```sh
TEST_MONGO_URI='mongodb://127.0.0.1:27017/?replicaSet=tutor-rs' npm test
```

The test checks document counts, ordering for equal timestamps, title preservation, fresh server and database connections, isolated model inputs, reads without model calls, and rollback after an injected partial write.

## Reopen chats in the Assignment 02 UI

From the [Assignment 02 folder](../02-multi-conversation-ai-chat/README.md), set the following in `.env.local`, then start or rebuild the frontend.

```dotenv
TUTOR_API_URL=http://127.0.0.1:8085
VITE_PERSISTENT_HISTORY=true
```

The sidebar loads saved chats through the list endpoint. Selecting a saved chat fetches its transcript and reuses its ID for follow-ups. React still holds unsent input in page memory.

In a Chrome check with a synthetic provider and local MongoDB, a chat reopened after both the tutor process and browser page restarted. The original request and the follow-up each returned HTTP 200 with UUID `67ab2900-3f7e-4496-9871-87417e77f2ab`, and the follow-up recalled the earlier JavaScript preference.

[Back to Week 3 index](../README.md)
