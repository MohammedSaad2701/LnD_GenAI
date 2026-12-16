export async function request(path, { method = "GET", data, signal } = {}) {
  const response = await fetch(`/api${path}`, {
    method,
    signal,
    headers: data === undefined ? undefined : { "Content-Type": "application/json" },
    body: data === undefined ? undefined : JSON.stringify(data),
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok || payload === null) {
    throw new Error(payload?.error || "Could not reach the dashboard API. Try again.");
  }
  return payload;
}
