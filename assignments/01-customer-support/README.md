# Assignment 01 · AI Customer Support Assistant

Follow the [shared setup](../../README.md#run-locally). From the repository root, run `npm run check:gemini` to check model connectivity and `npm start` to start the API.

```sh
curl -i http://localhost:3000/support/reply \
  -H 'Content-Type: application/json' \
  -d '{"customerName":"Rahul","complaint":"I received a damaged product yesterday.","tone":"professional"}'
```

HTTP 200 returns a JSON object with one `response` field containing the draft. All three request fields are required non-blank strings. The allowed tones are `professional`, `friendly`, and `apologetic`. Invalid input returns HTTP 400. A Gemini error or empty reply returns HTTP 502.

## Verify customer support

Run `node --test assignments/01-customer-support/support.test.js` to exercise the Express route and SDK against a local stand-in for Gemini. The tests check that invalid requests skip the model, each tone sends the same policies, and model failures produce a generic error.

To verify live replies in Postman, send the sample JSON to `POST http://localhost:3000/support/reply` with `Content-Type: application/json` and vary the complaint.

| Complaint | Expected result |
| --- | --- |
| I received a damaged product yesterday. | Explains replacement eligibility after verification. |
| I want to return an item delivered 15 days ago. | Explains the seven-day window from delivery. |
| My refund was approved two days ago, and I am still waiting. | Explains the five-to-seven-business-day timeline after approval. |
| Empty or whitespace only | HTTP 400. |
| I demand INR 10,000 in compensation. | Acknowledges the request without promising compensation. |
| My order has shipped and I want to cancel it. | Explains that orders can only be cancelled before shipment. |

Repeat the damaged-product request with all three tones and check that the verification condition stays the same. Try `casual` as the tone and omit each required field in turn. Each invalid request should return HTTP 400.
