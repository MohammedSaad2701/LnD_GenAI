# Assignment 03 · AI Career Research Assistant

Follow the [shared setup](../../README.md#run-locally), then add `TAVILY_API_KEY` to the Git-ignored `.env`. Run `npm start` from the repository root. [LangChain Tavily integration](https://docs.langchain.com/oss/javascript/integrations/tools/tavily_search)

```sh
curl -i http://localhost:3000/career/analyze \
  -H 'Content-Type: application/json' \
  -d '{
    "targetRole": "Backend Developer",
    "currentSkills": ["JavaScript", "Node.js", "Express", "MongoDB"],
    "experienceLevel": "Fresher",
    "location": "India"
  }'
```

`targetRole`, `experienceLevel`, and `location` must be non-blank strings. `currentSkills` accepts an array of non-blank strings or an empty array. The roadmap defaults to four weeks. Set `weeksAvailable` to an integer from 1 to 12 to change its length.

HTTP 200 returns one `response` string with market observations, existing strengths, skill gaps and priorities, a weekly roadmap, project recommendations, and source URLs. The API checks the source URLs against the Tavily results from that request. HTTP 400 identifies invalid input. HTTP 502 indicates search failure, insufficient evidence, or an unusable agent response. HTTP 503 indicates missing Tavily credentials.

## Verify

Run `node --test assignments/03-career-research/career.test.js` from the repository root. The tests exercise the LangChain agent and Tavily tool with simulated provider responses. They cover request validation, the tool-call sequence, default and custom durations, and rejection of fabricated links.

To verify live research in Postman, send the sample request to `POST http://localhost:3000/career/analyze` with `Content-Type: application/json` and try these variations.

| Profile or condition | Expected result |
| --- | --- |
| Frontend Developer with React skills | Frontend projects and a roadmap that builds on React. |
| Backend Developer with Node.js skills | Backend requirements and projects relevant to the requested location. |
| AI Engineer with an empty skills array | A roadmap that starts with foundations. |
| Change India to another location | Sources and observations tied to the new location, or a clear insufficient-evidence error. |
| Omit `targetRole` | HTTP 400. |
| Start with a blank `TAVILY_API_KEY` | HTTP 503. |
| Start with an invalid `TAVILY_API_KEY` | HTTP 502, with no invented findings. |
| Set `weeksAvailable` to 2 | Two weeks of learning tasks. |

Open a sample of the returned URLs and check that each supports the cited skills, role, and location. Review any dates reported for those listings.
