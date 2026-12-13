import { checkInterviewModel } from './model.js';

try {
  await checkInterviewModel();
  console.log('LangChain received text from Gemini.');
} catch {
  console.error('LangChain connectivity check failed. Verify the API key, model and network access.');
  process.exitCode = 1;
}
