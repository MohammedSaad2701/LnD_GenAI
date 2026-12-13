import { isToolMessage } from '@langchain/core/messages';

export function getTavilySourceUrls(messages, toolName) {
  const urls = new Set();

  for (const message of messages) {
    if (!isToolMessage(message) || message.name !== toolName || message.status === 'error') {
      continue;
    }

    let results;
    try {
      ({ results } = JSON.parse(message.text));
    } catch {
      continue;
    }
    if (!Array.isArray(results)) {
      continue;
    }

    for (const { url, content } of results.filter(Boolean)) {
      if (typeof url === 'string' && /^https?:\/\//i.test(url) && URL.canParse(url) &&
          typeof content === 'string' && content.trim() !== '') {
        urls.add(url);
      }
    }
  }

  return urls;
}
