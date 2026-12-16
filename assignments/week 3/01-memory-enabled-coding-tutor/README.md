# Assignment 01 — Memory-Enabled Coding Tutor

**Difficulty:** Easy–Medium | **Estimated effort:** 60–90 minutes | **Project:** Independent backend or StudyPilot extension

## Problem statement

A coding tutor answers isolated questions but cannot handle follow-ups such as “explain the previous example again.” Build a conversational tutor and demonstrate why application-managed conversation history is necessary.

## API contract

`POST /api/tutor/chat`

```json
{ "conversationId": "chat-1", "prompt": "I am a beginner learning closures. Explain with a small example." }
```

HTTP 200 returns `{ "conversationId": "chat-1", "response": "..." }`.

`DELETE /api/tutor/conversations/:id` clears the selected in-memory conversation and returns HTTP 204. Reusing the ID starts an empty history.

## Requirements

- [ ] First demonstrate stateless behaviour using system + current user messages only.
- [ ] Implement a single JavaScript array as an intermediate exercise and demonstrate shared-history risk with synthetic data.
- [ ] Replace the array with a Map keyed by conversation ID. Keep history management in a separate service.
- [ ] Pass system prompt, matching historical user/assistant messages and current prompt in chronological order to LangChain.
- [ ] Store both messages only after a successful nonempty response. Validate IDs and prompts. Return HTTP 400 for invalid requests and HTTP 502 for provider failure.
- [ ] Clear one conversation without affecting others. Keep each conversation's history separate.
- [ ] Include a terminal trace or sanitized test evidence comparing model inputs at each stage. Never log credentials or actual private conversations.

## Acceptance tests

| Scenario | Expected behaviour |
| --- | --- |
| Chat A says “My preferred language is JavaScript” and then asks which language | Recalls JavaScript |
| Chat B says “My preferred language is Python” and then asks which language | Recalls Python and keeps Chat A's information private |
| Ask to simplify the previous example | Uses the previous assistant message |
| Clear Chat A | The next Chat A request has empty previous history |
| Ask Chat B after clearing Chat A | Chat B retains its history |
| Restart the backend | All Map histories disappear |
| Missing ID or empty prompt | HTTP 400 |
| Model failure | Successful-turn history stays intact |

## Guided implementation (no solution code)

1. Create a tutor prompt and a stateless route. Run two follow-up calls and compare what the model sees.
2. Introduce a module-level array. Store role/content pairs for user and assistant messages. Repeat the tests and demonstrate why a global history is unsafe.
3. Refactor the service to use Map. Review `get`, `set`, `has`, and `delete`. Decide how to handle unseen IDs.
4. Modify the controller to validate IDs and assemble messages. Keep the current prompt out of the stored array until generation succeeds so it appears only once in model input.
5. Build a clear endpoint and test isolation using two IDs. Verify that prior history survives a model request failure.
6. Explain why conversation IDs alone provide no authentication, why memory is lost on restart, and why the array can grow indefinitely.

**Bonus:** Add dependency-free unit tests for the memory service using Node's test runner.

[StudyPlanner implementation and setup](studyPlanner/README.md) · [Back to Week 3 index](../README.md)
