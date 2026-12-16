import { generateText } from './model.js';

try {
  const reply = await generateText('Reply with a short greeting.');
  if (!reply?.trim()) {
    throw new Error('Empty reply');
  }
  console.log('Gemini returned text successfully.');
} catch {
  console.error('Gemini connectivity check failed. Verify the API key, model and network access.');
  process.exitCode = 1;
}
