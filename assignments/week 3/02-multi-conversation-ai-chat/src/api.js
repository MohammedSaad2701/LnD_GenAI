export async function askTutor(conversationId, prompt) {
  const result = await fetch("/api/tutor/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ conversationId, prompt }),
  });
  const payload = await result.json().catch(() => null);
  if (!result.ok) {
    throw new Error(payload?.error || "Could not reach the tutor. Try again.");
  }
  if (payload?.conversationId !== conversationId || typeof payload.response !== "string" || !payload.response.trim()) {
    throw new Error("The tutor returned an invalid reply. Try again.");
  }
  return payload.response;
}

async function readHistory(path, signal) {
  const result = await fetch(path, { signal });
  const payload = await result.json().catch(() => null);
  if (!result.ok || payload === null) {
    throw new Error(payload?.error || "Could not load conversation history. Try again.");
  }
  return payload;
}

export function listConversations(signal) {
  return readHistory("/api/conversations", signal);
}

export async function readConversation(id) {
  const payload = await readHistory(`/api/conversations/${encodeURIComponent(id)}/messages`);
  return payload.messages.map(({ role, content }) => ({ role, text: content }));
}
