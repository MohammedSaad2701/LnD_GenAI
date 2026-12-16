# Assignment 04 · AI University Helpdesk Agent

Follow the [shared setup](../../README.md#run-locally), then run `npm start` from the repository root. This endpoint uses Gemini and the local university lookup tool. The policy records are fictional. [LangChain tools documentation](https://docs.langchain.com/oss/javascript/langchain/tools)

```sh
curl -i http://localhost:3000/helpdesk/chat \
  -H 'Content-Type: application/json' \
  -d '{"prompt":"What happens if my attendance is 70%?"}'
```

The endpoint accepts a non-blank `prompt` string and returns one `response` string on HTTP 200. Invalid prompts return HTTP 400 and model failures return a generic HTTP 502. If a lookup finds no policy, the response says the information is unavailable.

The agent can call `get_university_information` once per topic. The server logs each actual execution with its topic and whether it found a match. Edit `university-information.js` to update the policy records.

## Verify

Run `node --test assignments/04-university-helpdesk/helpdesk.test.js` from the repository root. The tests exercise lookup normalization, Zod validation, actual tool executions, and API responses with simulated Gemini output.

To check live topic selection in Postman, send each prompt to `POST http://localhost:3000/helpdesk/chat` and inspect the server logs.

| Prompt | Expected result |
| --- | --- |
| Can I enter the library at 9 PM? | 9 PM is within the 8 AM–10 PM opening hours. |
| What time does the library close? | 10 PM, using the same library lookup. |
| When must I pay fees? | December 5. |
| Is 70% attendance enough? | 70% is below the required 75%. |
| When are exams and fees due? | Looks up both topics. Exams begin December 15 and fees are due December 5. |
| What is the hostel Wi-Fi password? | Information unavailable. |
| Am I guaranteed a scholarship with 9.2 CGPA? | Eligible to apply. An award is not guaranteed. |
