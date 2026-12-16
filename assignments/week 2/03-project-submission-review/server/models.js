import mongoose from "mongoose";
import { limits } from "../shared/limits.js";

const { Schema } = mongoose;
const requiredText = maxlength => ({ type: String, required: true, trim: true, maxlength });

const criterionSchema = new Schema({
  name: requiredText(limits.criterionName),
  description: requiredText(limits.criterionDescription),
}, { _id: false });

const rubricSchema = new Schema({
  title: requiredText(limits.title),
  assignmentInstructions: requiredText(limits.instructions),
  criteria: {
    type: [criterionSchema],
    validate: criteria => criteria.length >= 1 && criteria.length <= limits.criteria,
  },
}, { timestamps: true });

const submissionSchema = new Schema({
  rubricId: { type: Schema.Types.ObjectId, ref: "Rubric", required: true },
  projectName: requiredText(limits.projectName),
  summary: requiredText(limits.summary),
  codeExcerpt: { type: String, maxlength: limits.codeExcerpt, default: "" },
  status: { type: String, enum: ["pending", "reviewed"], default: "pending" },
}, { timestamps: true });

const reviewSchema = new Schema({
  submissionId: { type: Schema.Types.ObjectId, ref: "Submission", required: true },
  draftFeedback: { ...requiredText(limits.feedback), immutable: true },
  finalFeedback: {
    type: String,
    trim: true,
    maxlength: limits.feedback,
    required() { return this.status === "approved"; },
  },
  status: { type: String, enum: ["draft", "approved"], default: "draft" },
  approvedAt: Date,
}, { timestamps: true });

reviewSchema.index({ submissionId: 1, createdAt: -1, _id: -1 });

export const Rubric = mongoose.model("Rubric", rubricSchema);
export const Submission = mongoose.model("Submission", submissionSchema);
export const Review = mongoose.model("Review", reviewSchema);
