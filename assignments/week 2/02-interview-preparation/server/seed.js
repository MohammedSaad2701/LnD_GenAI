import "dotenv/config";
import mongoose from "mongoose";
import { InterviewProfile } from "./models.js";

const profiles = [
  { role: "Frontend Developer", experienceLevel: "Intermediate", topics: ["JavaScript", "React", "Browser APIs"] },
  { role: "Frontend Developer", experienceLevel: "Advanced", topics: ["JavaScript", "React", "Browser APIs"] },
];

if (!process.env.MONGO_URI?.trim()) throw new Error("Set MONGO_URI in the assignment's .env file.");
await mongoose.connect(process.env.MONGO_URI);
try {
  for (const profile of profiles) {
    await InterviewProfile.updateOne(profile, { $setOnInsert: profile }, { upsert: true, runValidators: true });
  }
  console.log("Two synthetic frontend interview profiles are ready.");
} finally {
  await mongoose.disconnect();
}
