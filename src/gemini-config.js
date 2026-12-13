import 'dotenv/config';

export const apiKey = process.env.GEMINI_API_KEY?.trim();
export const model = process.env.GEMINI_MODEL?.trim();

if (!apiKey || !model) {
  throw new Error('Set GEMINI_API_KEY and GEMINI_MODEL before running the API.');
}
