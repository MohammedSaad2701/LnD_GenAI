# Assignment 06 · AI Shopping Advisor and Market Comparison Agent

Follow the [shared setup](../../README.md#run-locally), then run `npm start`. Add `TAVILY_API_KEY` to `.env` to enable external research. Store lookups and general questions use Gemini without a Tavily key. [LangChain Tavily integration](https://docs.langchain.com/oss/javascript/integrations/tools/tavily_search)

```sh
curl -i http://localhost:3000/shopping/chat \
  -H 'Content-Type: application/json' \
  -d '{"prompt":"I am a software engineering student. Which in-stock laptop has at least 16GB RAM and costs INR 60,000 or less?"}'
```

Send a non-blank `prompt` string. HTTP 200 returns one `response` string. Invalid input returns HTTP 400. Provider failures or web findings that fail source validation return HTTP 502.

The catalogue uses fictional INR prices and stock counts. Its tools support product lookup, availability checks, and inclusive price and RAM filters. The bundle calculator combines selected products and quantities, checks aggregate stock, and compares the total with one shared budget.

When the agent uses Tavily, the response separates store facts from external observations and lists the exact URLs it retrieved and used. The catalogue gives product families and limited specifications, so a comparison to an online listing includes a configuration caveat. The server logs executed tools for verification.

## Verify

Run `node --test assignments/06-shopping-advisor/shopping.test.js` from the repository root. The tests cover catalogue and bundle rules, tool validation, and the agent’s request and response handling with simulated Gemini and Tavily.

To check live tool selection in Postman, send these prompts to `POST /shopping/chat`.

| Prompt | Expected result |
| --- | --- |
| Price of MacBook Air? | INR 90,000 from the catalogue. |
| Laptops priced at INR 60,000 or less? | Lenovo, ASUS and Dell, with Dell shown as out of stock. |
| Is Dell Inspiron available? | Out of stock. |
| Recommend an available 16GB laptop within INR 60,000. | ASUS Vivobook at INR 55,000. |
| Compare ASUS Vivobook with online prices. | A store lookup and Tavily research, with retrieved sources and a model-configuration caveat. |
| Laptop and accessories within INR 60,000. | Multiple lookups and one combined budget check. |
| What is an operating system? | Direct answer with no tool calls. |

Only the requested market comparison should use Tavily in these examples. Open any returned links to check the listing details and price currency.
