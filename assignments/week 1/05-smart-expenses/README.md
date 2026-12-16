# Assignment 05 · AI Smart Expense Assistant

Follow the [shared setup](../../README.md#run-locally) and start the API with `npm start`. The sample ledger covers one simulated month in INR. Its opening budget is INR 20,000. [LangChain tools documentation](https://docs.langchain.com/oss/javascript/langchain/tools)

```sh
curl -i http://localhost:3000/expenses/chat \
  -H 'Content-Type: application/json' \
  -d '{"prompt":"Where am I spending the most money and how much budget is left?"}'
```

`prompt` must be a non-blank string. HTTP 200 returns one `response` string. Invalid input returns HTTP 400 and a generation failure returns HTTP 502.

The agent can use four independent Zod-validated tools for total spending, category spending, the category breakdown, and budget status. All totals and projected balances come from JavaScript calculations. For a hypothetical purchase, the budget tool accepts a `proposedAmount` and calculates the projected balance and any overage without recording an expense. The server logs each executed tool name and its input.

## Add an expense

Authorizing a write requires a separate `authorizedExpense` field with the exact category and amount, in addition to the prompt requesting the action.

```sh
curl -i http://localhost:3000/expenses/chat \
  -H 'Content-Type: application/json' \
  -d '{
    "prompt": "Record INR 250.50 for food.",
    "authorizedExpense": { "category": "food", "amount": 250.50 }
  }'
```

The amount must be positive and representable in whole paise. The application checks the authorization against the tool arguments and commits at most one entry per request after the model produces an answer. Records are shared in process memory and reset when the server restarts.

## Verify

Run `node --test assignments/05-smart-expenses/expenses.test.js` from the repository root. The tests check the exact calculations, schema validation, multi-tool execution, and write authorization with simulated Gemini responses.

To verify live tool selection, send the following prompts with the original ledger and inspect the tool logs.

| Prompt | Expected result |
| --- | --- |
| How much have I spent? | INR 13,500. |
| How much did I spend on food? | INR 2,200. |
| Which category is highest? | Shopping at INR 5,500. |
| How much budget remains? | INR 6,500. |
| Can I spend another INR 8,000? | Would exceed the budget by INR 1,500. |
| How can I reduce expenses? | Suggestions tied to the category breakdown. |
| How much did I spend on rent? | No rent expenses recorded. |
| Where am I spending the most, and what is left? | Shopping at INR 5,500 and INR 6,500 remaining. |
