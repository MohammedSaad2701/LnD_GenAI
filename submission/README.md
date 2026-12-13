# Submission evidence

The offline suite passed 34 tests and sent 131 HTTP requests to the six Express endpoints. The screenshots show selected request bodies, status codes, and response fields captured from that run. Gemini and Tavily replies were simulated. The custom tools and JavaScript calculations executed normally.

| Assignment | HTTP requests exercised | Screenshot |
| --- | ---: | --- |
| 01 · Customer support | 21 | [Policy replies and validation](screenshots/01-customer-support.png) |
| 02 · Interview feedback | 33 | [Answer quality cases and validation](screenshots/02-interview-feedback.png) |
| 03 · Career research | 21 | [Profiles, search evidence, and failure cases](screenshots/03-career-research.png) |
| 04 · University helpdesk | 17 | [Single-topic, multi-topic, and missing policies](screenshots/04-university-helpdesk.png) |
| 05 · Smart expenses | 21 | [Calculations, recommendations, and authorized update](screenshots/05-smart-expenses.png) |
| 06 · Shopping advisor | 18 | [Catalogue, bundle, comparison, and general question](screenshots/06-shopping-advisor.png) |

The [terminal log](terminal.log) includes Tavily execution traces and the executed helpdesk, expense, and catalogue tools. Reproduce the offline tests and tool logs from the repository root.

```sh
SHOW_TOOL_LOGS=1 npm test
```

Live Gemini response quality, automatic tool selection, and current Tavily source relevance still need verification with valid credentials. The [setup and assignment guides](../README.md) include the HTTP requests for that pass. All captured inputs and sources are fixtures.
