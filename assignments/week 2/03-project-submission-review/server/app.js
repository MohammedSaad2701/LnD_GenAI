import express from "express";
import { fileURLToPath } from "node:url";
import {
  approveReview, createRubric, createSubmission, generateReview, listReviews, listRubrics, listSubmissions,
} from "./controllers.js";
import { RequestError } from "./validation.js";

const dist = fileURLToPath(new URL("../dist/", import.meta.url));

export function createApp(llm) {
  const app = express();

  app.use("/api", express.json({ limit: "160kb" }));
  app.route("/api/rubrics").post(createRubric).get(listRubrics);
  app.route("/api/submissions").post(createSubmission).get(listSubmissions);
  app.route("/api/submissions/:id/reviews").post(generateReview(llm)).get(listReviews);
  app.patch("/api/reviews/:id/approve", approveReview);
  app.use("/api", (_req, res) => res.status(404).json({ error: "API route not found." }));
  app.use(express.static(dist));

  app.use((error, _req, res, _next) => {
    if (error instanceof RequestError) return res.status(error.status).json({ error: error.message });
    if (["entity.parse.failed", "entity.too.large"].includes(error.type)) {
      return res.status(400).json({ error: "Provide valid JSON within the request size limit." });
    }
    console.error("Request failed", error.name);
    return res.status(500).json({ error: "The server could not complete the request." });
  });
  return app;
}
