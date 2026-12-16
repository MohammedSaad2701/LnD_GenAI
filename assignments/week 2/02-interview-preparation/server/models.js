import { Schema, model } from "mongoose";
import { experienceLevels, limits, rubrics } from "./validation.js";

const profile = new Schema({
  role: { type: String, required: true, trim: true, maxlength: limits.role },
  experienceLevel: { type: String, required: true, enum: experienceLevels },
  topics: {
    type: [{ type: String, required: true, trim: true, maxlength: limits.topic }],
    validate: topics => topics.length >= 1 && topics.length <= limits.topics,
  },
}, { timestamps: true, versionKey: false });

const profileReference = { type: Schema.Types.ObjectId, ref: "InterviewProfile", required: true };

const practiceSet = new Schema({
  profileId: profileReference,
  questionsText: { type: String, required: true, trim: true },
}, { timestamps: { updatedAt: false }, versionKey: false });

const answerReview = new Schema({
  profileId: profileReference,
  question: { type: String, required: true, trim: true, maxlength: limits.question },
  answer: { type: String, required: true, trim: true, maxlength: limits.answer },
  feedback: { type: String, required: true, trim: true, maxlength: limits.feedback },
  rubric: { type: String, enum: rubrics, default: "conceptual" },
}, { timestamps: { updatedAt: false }, versionKey: false });

answerReview.index({ profileId: 1, createdAt: -1, _id: -1 });

export const InterviewProfile = model("InterviewProfile", profile);
export const PracticeSet = model("PracticeSet", practiceSet);
export const AnswerReview = model("AnswerReview", answerReview);
