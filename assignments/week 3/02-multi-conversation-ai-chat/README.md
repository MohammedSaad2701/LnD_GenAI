# Assignment 02 — Multi-Conversation AI Chat UI

**Difficulty:** Medium | **Estimated effort:** 90 minutes | **Project:** Continuation of Assignment 01

Create separate chats for interview preparation, React, and JavaScript. Students can create a chat and switch between conversations while the page is open.

## Run locally

Use Node.js 22.12 or later. Start the [Assignment 01 tutor](../01-memory-enabled-coding-tutor/studyPlanner/README.md) first. The frontend proxies requests to the tutor on port 8084. If the tutor uses another port, copy `.env.example` to `.env.local` and update `TUTOR_API_URL`.

From the Assignment 02 directory, run the following commands.

```sh
npm ci
npm run dev
```

Open http://localhost:5176. To check a production build locally, run `npm run build` and `npm run preview`, then open http://localhost:4176.

## API contract

`POST /api/tutor/chat` receives the selected conversation's UUID and current prompt.

```json
{ "conversationId": "<UUID>", "prompt": "Explain closures with a small example." }
```

HTTP 200 returns the same UUID and a reply.

```json
{ "conversationId": "<same UUID>", "response": "..." }
```

## Requirements

- Create a UUID once for each new chat with `crypto.randomUUID()`.
- Track the active chat and keep the chat list, titles, and transcripts in React state.
- Start new chats with blank transcripts. Restore each transcript when it is selected.
- Send the selected UUID and append completed replies to their originating conversation.
- Disable chat switching and sending while the tutor is replying.
- Disable empty submissions and show a loading indicator and an error on failure.
- Reuse the Map-backed tutor API.

React state holds the sidebar, transcript, and draft text for each chat. The tutor holds successful turns in server RAM, keyed by UUID. The browser sends only the UUID and the current prompt. The server builds the LangChain input from the tutor instructions, the selected history, and the new prompt. A page refresh replaces the browser's chat list with a blank chat. Earlier histories stay in server RAM until cleared through the tutor API or the server process ends.

To reopen saved chats after a refresh, enable the [optional Assignment 03 backend](../03-persistent-conversation-history/README.md#reopen-chats-in-the-assignment-02-ui).

## Acceptance checks

| Scenario | Expected behaviour |
| --- | --- |
| Send two messages in Chat A | Both network requests carry the same UUID |
| Create Chat B | Its UUID is new and its transcript is empty |
| Ask Chat B about something discussed only in A | The model input contains no Chat A turns |
| Switch to Chat A and send a follow-up | Its transcript returns and the request reuses its UUID |
| Try to switch during a pending reply | The chat controls are disabled |
| The provider returns an error | The frontend shows the error, keeps the draft, and adds no assistant reply |
| Refresh | Previous chats and transcripts disappear from the page |

Use the browser Network tab to compare the `conversationId` fields for successful requests and inspect the response status for failures. The same endpoint accepts the example request body in Postman. Use synthetic topics and prompts.

### Browser verification

Headless Chrome exercised the production bundle against the Assignment 01 API with synthetic model responses. The network capture recorded these results.

| Request | Conversation UUID | HTTP |
| --- | --- | --- |
| Set Chat A's JavaScript preference | `4ac85ead-4b75-4026-8587-b93fa3bfe6f7` | 200 |
| Ask Chat A to recall the preference | `4ac85ead-4b75-4026-8587-b93fa3bfe6f7` | 200 |
| Ask Chat B to recall the preference | `076b4bcd-caab-4038-91b3-02e2ae900d4e` | 200 |
| Switch back to Chat A and ask another question | `4ac85ead-4b75-4026-8587-b93fa3bfe6f7` | 200 |
| Simulate a provider failure in Chat A | `4ac85ead-4b75-4026-8587-b93fa3bfe6f7` | 502 |

Chat B's first model input contained only the system and current user messages. Switching was blocked during a delayed reply. The failed request left the assistant transcript unchanged, and refreshing opened a blank chat.

## Guided implementation (no solution code)

1. Inspect StudyPilot's `Chat.jsx`, API helper, and backend contract.
2. Design React state around an active ID, a keyed chat collection, drafts, pending state, and errors. Derive the visible transcript from the active ID.
3. Implement New Chat and selection. Use stable IDs and a title from the first message.
4. Capture the originating ID before calling the API. Update the originating transcript immutably when the reply arrives.
5. Compare transmitted IDs in the browser Network tab and Postman.
6. Explain what lives in React state, what lives in server RAM, and what LangChain receives.

**Bonus:** Add a local-only delete or clear action. If you also clear server history, pass the selected ID to the tutor API and explain how that differs from removing a local chat.

[Back to Week 3 index](../README.md)
