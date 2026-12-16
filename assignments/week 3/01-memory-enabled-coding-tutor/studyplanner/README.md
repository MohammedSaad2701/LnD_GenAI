# Assignment 01 — Memory-Enabled Coding Tutor

The Express tutor uses LangChain and Gemini to answer coding questions. The app supplies the system prompt, the selected conversation's successful turns in chronological order, and the current question. The model generates a reply. JavaScript validates the request, selects the history, and commits the user and assistant messages only after a nonempty reply.

## Run locally

Use Node.js 22.12 or later. From `studyPlanner`:

```sh
npm ci
cp -n .env.example .env
```

Set `GEMINI_API_KEY` in `.env`, then run `npm start`. The tutor listens on `127.0.0.1:8084` by default and uses the model configured in `04-LangChain.js`.

| Method and path | Request | Success |
| --- | --- | --- |
| `POST /api/tutor/chat` | `{"conversationId":"chat-1","prompt":"Explain closures simply."}` | HTTP 200 with `conversationId` and `response` |
| `DELETE /api/tutor/conversations/:id` | Conversation ID in the path | HTTP 204 with an empty body |

IDs accept 1–64 ASCII letters, digits, underscores, or hyphens. Prompts must be nonblank and at most 4,000 characters. Invalid requests return 400. Failed or empty model responses return 502 and leave successful turns intact. Clearing an unknown ID also returns 204. Reuse an ID for follow-ups.

## Compare the three stages

`node 05-LanchainChat.js` runs the stateless lesson at `POST /chat`. Send a preference, then ask the tutor to recall it in a second request. The model receives its system prompt and the current request each time.

`npm run demo:memory` reproduces the [sanitized model-input trace](memory-trace.jsonl) using synthetic messages and a deterministic stand-in for Gemini. Each stage sends a JavaScript preference to Chat A, then asks for the preference from Chat B and Chat A.

| Stage | Chat B | Chat A |
| --- | --- | --- |
| Stateless | No preference available | Cannot recall its preference |
| Shared array | Receives Chat A's JavaScript preference | Can recall JavaScript |
| Per-ID Map | No preference available | Recalls JavaScript |

The shared array is an offline demonstration. The tutor API uses an in-memory Map. An ID selects a thread, so anyone who knows an ID can use it. Authentication would require verifying the caller and authorizing access separately. Restarting the process drops all threads. Both the shared array and the per-ID message arrays can grow indefinitely in a long-running process as turns accumulate. Clearing a conversation frees its stored history.

## Verify

Run `npm test` without a Gemini key. The HTTP tests use Express and a synthetic provider to check recall, isolation, follow-ups that reference earlier assistant messages, clearing, startup with fresh memory, validation, and provider failures. The dependency-free memory tests also check request ordering and clearing during generation.

[Assignment brief](../README.md) · [Back to Week 3 index](../../README.md)
