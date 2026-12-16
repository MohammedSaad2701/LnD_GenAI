# Assignment 01 — Personalized AI Study Plan Generator

**Difficulty** Medium  
**Estimated effort** 60–90 minutes  
**Project** StudyPilot extension

Extend StudyPilot so learners can preview a day-by-day plan for a saved goal, edit the draft, and save it when satisfied. Regenerating a preview should leave the database unchanged.

## Run the assignment

Use the [StudyPilot setup instructions](study-pilot-ai/README.md#run-locally-node-20) to start the app, then create a demo account. From `study-pilot-ai/server`, run `npm run seed:react -- learner@example.com` with that account's email. Reload StudyPilot, open **Plans**, and select the React goal under **Create a plan with AI**. Preview or regenerate the draft, edit the text if needed, and select **Confirm and save**.

From the same server directory, run `node --test`. Set `TEST_MONGO_URI` to a local test MongoDB server to run the authenticated API tests with simulated Gemini output.

## Synthetic goal

Seed the existing `StudyGoal` model with a Beginner React goal covering Hooks, Routing, and Redux. Set the deadline four UTC calendar days after today and allow 1.5 study hours per day. Including both today and the deadline gives five days and 7.5 hours.

## API contract

### Preview

Send `POST /api/plans/preview` with the ID of a saved goal.

```json
{ "goalId": "<existing MongoDB goal ID>" }
```

HTTP 200 returns the plan draft and the version of the goal used to generate it.

```json
{
  "goalId": "<existing MongoDB goal ID>",
  "days": 5,
  "availableHours": 7.5,
  "goalVersion": "<goal updatedAt ISO string>",
  "generatedPlan": "Day 1: ..."
}
```

Load the deadline, hours, proficiency, and topics from MongoDB. Use the existing LangChain planner service and its separate prompt to request plain text with practice and revision within the daily and total time budgets. Preview and regeneration leave `StudyPlan` unchanged.

### Confirm

Send `POST /api/plans/confirm` with the preview version and the draft approved by the learner.

```json
{
  "goalId": "<existing MongoDB goal ID>",
  "goalVersion": "<version from preview>",
  "generatedPlan": "<student-approved draft>"
}
```

Revalidate the saved goal and deadline before writing. HTTP 201 returns the saved `StudyPlan` with the matching `goalId`, submitted `generatedPlan`, and `source: "ai"`. The text can include learner edits. Confirmation needs no additional model call.

## Acceptance checks

| Scenario | Expected behaviour |
| --- | --- |
| Deadline four UTC calendar days away at 1.5 hours per day | Five days and 7.5 hours |
| Deadline today | One day |
| Past deadline or more than 30 inclusive days | HTTP 400 before model invocation |
| Malformed ID, blank draft, or draft over 50,000 characters | HTTP 400 |
| Well-formed ID for a missing goal | HTTP 404 |
| Preview or regeneration | No additional StudyPlan documents |
| Confirm a current preview | One saved StudyPlan linked to the goal |
| Goal edited since preview | HTTP 409 and a prompt to preview again |
| Provider failure or empty response | HTTP 502 with no new plan |
| Database error | HTTP 500 |

Add goal selection, loading and error states, an editable preview, regeneration, and confirmation to the Plans page. Clear the preview when the selected goal changes. Check the document count before and after preview and confirmation, and review sample schedules for realistic time allocations. JavaScript enforces calendar and budget calculations because prompt instructions alone cannot guarantee the model's allocation.

The Plans page sends an `Idempotency-Key` UUID with confirmation. Retrying the same draft with the same key reuses the saved plan.

[Back to Week 2](../README.md)
