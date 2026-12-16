import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import StudyGoal from "../models/StudyGoal.js";
import { User } from "../models/User.js";

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error("Usage: npm run seed:react -- <existing demo account email>");
  process.exitCode = 1;
} else {
  try {
    await connectDB();
    const account = await User.findOne({ email }).select("_id");
    if (!account) throw new Error("Create the demo account in StudyPilot before seeding a goal.");

    const deadline = new Date();
    deadline.setUTCHours(0, 0, 0, 0);
    deadline.setUTCDate(deadline.getUTCDate() + 4);
    const fields = {
      owner: account._id,
      subject: "React",
      topics: ["Hooks", "Routing", "Redux"],
      deadline,
      hoursPerDay: 1.5,
      proficiency: "Beginner",
      status: "active",
    };
    const goal = await StudyGoal.findOneAndUpdate(
      fields, { $setOnInsert: fields }, { upsert: true, new: true, runValidators: true },
    );
    console.log(`React study goal ${goal.id} is ready. Deadline ${deadline.toISOString().slice(0, 10)} UTC.`);
  } catch (error) {
    console.error("Could not seed the React goal.", error instanceof mongoose.MongooseError ? error.name : error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}
