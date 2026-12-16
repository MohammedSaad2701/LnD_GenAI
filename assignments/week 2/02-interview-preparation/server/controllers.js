import { InterviewProfile, PracticeSet, AnswerReview } from "./models.js";
import { limits, RequestError, requiredText, rubrics, validateProfile } from "./validation.js";

async function findProfile(id) {
  if (typeof id !== "string" || !/^[0-9a-f]{24}$/i.test(id)) {
    throw new RequestError(400, "Provide a valid profile ID.");
  }
  const profile = await InterviewProfile.findById(id).lean();
  if (!profile) throw new RequestError(404, "Interview profile not found.");
  return profile;
}

function profileContext({ role, experienceLevel, topics }) {
  return { role, experienceLevel, topics };
}

export async function createProfile(req, res) {
  const profile = await InterviewProfile.create(validateProfile(req.body ?? {}));
  res.status(201).json(profile);
}

export async function listProfiles(_req, res) {
  res.json(await InterviewProfile.find().sort({ createdAt: -1, _id: -1 }).lean());
}

export async function listReviews(req, res) {
  const profile = await findProfile(req.params.id);
  const reviews = await AnswerReview.find({ profileId: profile._id })
    .sort({ createdAt: -1, _id: -1 }).lean();
  res.json(reviews);
}

export function practiceControllers(interview) {
  return {
    async generate(req, res) {
      const { profileId, questionCount } = req.body ?? {};
      if (!Number.isInteger(questionCount) || questionCount < 1 || questionCount > limits.questionCount) {
        throw new RequestError(400, "Question count must be an integer from 1 to 10.");
      }
      const profile = await findProfile(profileId);
      const questionsText = await interview.generateQuestions(profileContext(profile), questionCount);
      const practiceSet = await PracticeSet.create({ profileId: profile._id, questionsText });
      res.status(201).json(practiceSet);
    },

    async review(req, res) {
      const { profileId, rubric = "conceptual" } = req.body ?? {};
      const question = requiredText(req.body?.question, "Question", limits.question);
      const answer = requiredText(req.body?.answer, "Answer", limits.answer);
      if (!rubrics.includes(rubric)) throw new RequestError(400, "Choose a valid evaluation rubric.");
      const profile = await findProfile(profileId);
      const feedback = await interview.reviewAnswer(profileContext(profile), question, answer, rubric);
      const review = await AnswerReview.create({ profileId: profile._id, question, answer, feedback, rubric });
      res.status(201).json(review);
    },
  };
}
