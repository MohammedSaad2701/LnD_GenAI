import mongoose from "mongoose";
import { limits } from "../shared/limits.js";
import { Review, Rubric, Submission } from "./models.js";
import { reviewInstructions, submissionEvidence } from "./prompts.js";
import { id, object, RequestError, rubricInput, submissionInput, text } from "./validation.js";

async function findRecord(Model, value, label) {
  const record = await Model.findById(id(value, `${label} ID`));
  if (!record) throw new RequestError(404, `${label} not found.`);
  return record;
}

export async function createRubric(req, res) {
  res.status(201).json(await Rubric.create(rubricInput(req.body)));
}

export async function listRubrics(_req, res) {
  res.json(await Rubric.find().sort({ createdAt: -1, _id: -1 }));
}

export async function createSubmission(req, res) {
  const input = submissionInput(req.body);
  await findRecord(Rubric, input.rubricId, "Rubric");
  res.status(201).json(await Submission.create(input));
}

export async function listSubmissions(_req, res) {
  res.json(await Submission.find().sort({ createdAt: -1, _id: -1 }));
}

export async function listReviews(req, res) {
  const submission = await findRecord(Submission, req.params.id, "Submission");
  res.json(await Review.find({ submissionId: submission.id }).sort({ createdAt: -1, _id: -1 }));
}

export function generateReview(llm) {
  return async (req, res) => {
    const submission = await findRecord(Submission, req.params.id, "Submission");
    const rubric = await findRecord(Rubric, String(submission.rubricId), "Rubric");
    const draftFeedback = await llm.generateText(reviewInstructions(rubric), submissionEvidence(submission));
    res.status(201).json(await Review.create({ submissionId: submission.id, draftFeedback }));
  };
}

export async function approveReview(req, res) {
  const reviewId = id(req.params.id, "Review ID");
  const finalFeedback = text(object(req.body).finalFeedback, "Final feedback", limits.feedback);

  const approved = await mongoose.connection.transaction(async session => {
    const review = await Review.findById(reviewId).session(session);
    if (!review) throw new RequestError(404, "Review not found.");
    if (review.status !== "draft") throw new RequestError(409, "This review is already approved.");

    const submission = await Submission.findById(review.submissionId).session(session);
    if (!submission) throw new RequestError(404, "Submission not found.");

    review.set({ status: "approved", finalFeedback, approvedAt: new Date() });
    submission.status = "reviewed";
    await review.save({ session });
    await submission.save({ session });
    return review;
  });
  res.json(approved);
}
