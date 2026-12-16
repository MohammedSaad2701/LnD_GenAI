import express from "express";
import { fileURLToPath } from "node:url";
import { createProfile, listProfiles, listReviews, practiceControllers } from "./controllers.js";
import { RequestError } from "./validation.js";

const dist = fileURLToPath(new URL("../dist/", import.meta.url));

export function createApp(interview) {
  const app = express();
  const practice = practiceControllers(interview);

  app.use("/api", express.json({ limit: "100kb" }));
  app.route("/api/profiles").post(createProfile).get(listProfiles);
  app.get("/api/profiles/:id/reviews", listReviews);
  app.post("/api/practice/generate", practice.generate);
  app.post("/api/practice/review", practice.review);
  app.use("/api", (_req, res) => res.status(404).json({ error: "API route not found." }));
  app.use(express.static(dist));

  app.use((error, _req, res, _next) => {
    if (error instanceof RequestError) return res.status(error.status).json({ error: error.message });
    if (["entity.parse.failed", "entity.too.large"].includes(error.type)) {
      return res.status(400).json({ error: "Provide a valid JSON request within the size limit." });
    }
    console.error("Request failed", error.name);
    return res.status(500).json({ error: "The server could not complete the request." });
  });
  return app;
}
