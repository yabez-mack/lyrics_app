const BASE_URL = "https://api.bcmmovement.in/lyric";

/** POSTs JSON to the lyrics API. Rejects when the phone is offline or the server cannot be reached. */
export async function postJson(endpoint: string, body: object, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${BASE_URL}/${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const text = await response.text();
    try {
      return JSON.parse(text);
    } catch {
      const failure = new Error(`Server sent an unexpected reply (HTTP ${response.status}).`);
      failure.name = response.status >= 500 ? "ServerError" : "BadReply";
      throw failure;
    }
  } finally {
    clearTimeout(timer);
  }
}

export const OFFLINE_TITLE = "No internet connection";

/**
 * Turns a failed request into an alert title and message. Only real connection
 * problems say "No internet"; anything else shows what actually went wrong.
 */
export function describeError(error: unknown, offlineHint: string): [string, string] {
  console.warn("[api-error]", String(error));
  const text = String((error as any)?.message ?? error);
  if ((error as any)?.name === "ServerError") {
    return [
      "Server problem",
      "The server could not save right now (error 500). This is a problem on the server, not your phone or internet. Please try again later, or ask your admin to check the lyrics server.",
    ];
  }
  if (/abort/i.test(text) || (error as any)?.name === "AbortError") {
    return ["Request timed out", "The server took too long to answer. Please try again."];
  }
  if (/network request failed|failed to fetch|network error/i.test(text)) {
    return [OFFLINE_TITLE, offlineHint];
  }
  return ["Something went wrong", text];
}
