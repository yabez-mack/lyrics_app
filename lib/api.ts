const BASE_URL = "https://api.bcmmovement.in/lyric";

/** POSTs JSON to the lyrics API. Rejects when the phone is offline or the server cannot be reached. */
export async function postJson(
  endpoint: string,
  body: object,
  timeoutMs = 15000,
) {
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
      const failure = new Error(
        `Server sent an unexpected reply (HTTP ${response.status}).`,
      );
      failure.name = response.status >= 500 ? "ServerError" : "BadReply";
      throw failure;
    }
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Same as postJson, but reports how much of the request body has been sent (0 to 1).
 * Used for big uploads such as an mp3. fetch cannot report upload progress, XMLHttpRequest can.
 */
export function postJsonProgress(
  endpoint: string,
  body: object,
  onProgress: (fraction: number) => void,
  timeoutMs = 120000,
): Promise<any> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${BASE_URL}/${endpoint}`);
    xhr.setRequestHeader("Content-Type", "application/json");
    xhr.timeout = timeoutMs;
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total > 0) onProgress(e.loaded / e.total);
    };
    xhr.onload = () => {
      onProgress(1);
      try {
        resolve(JSON.parse(xhr.responseText));
      } catch {
        const failure = new Error(
          `Server sent an unexpected reply (HTTP ${xhr.status}).`,
        );
        failure.name = xhr.status >= 500 ? "ServerError" : "BadReply";
        reject(failure);
      }
    };
    xhr.onerror = () => reject(new Error("Network request failed"));
    xhr.ontimeout = () => {
      const failure = new Error("Request timed out");
      failure.name = "AbortError";
      reject(failure);
    };
    xhr.send(JSON.stringify(body));
  });
}

export const OFFLINE_TITLE = "No internet connection";

// Signs that a message is program output (a server traceback, a library error) and not a sentence for people.
const TECHNICAL =
  /traceback|exception|error:|no module named|call to function|rejected|object has no|nonetype|undefined|\bnull\b|json|unexpected|errno|duplicate entry|\w\.\w+\.\w|[a-z]_[a-z]|[{}<>\[\]]|^\(\d|^'|[\s(]'[^']+'/i;

/** The message itself if a person can read it, otherwise `fallback`. The raw text goes to the log. */
export function plainMessage(message: unknown, fallback: string): string {
  const text = String(message ?? "").trim();
  if (text && text.length <= 160 && !TECHNICAL.test(text)) return text;
  if (text) console.warn("[hidden-error]", text);
  return fallback;
}

/**
 * Turns a failed request into an alert title and message. Only real connection
 * problems say "No internet"; anything else shows what went wrong, if it can be said plainly.
 */
export function describeError(
  error: unknown,
  offlineHint: string,
): [string, string] {
  console.warn("[api-error]", String(error));
  const text = String((error as any)?.message ?? error);
  if ((error as any)?.name === "ServerError") {
    return [
      "Server problem",
      "The server could not save right now (error 500). This is a problem on the server, not your phone or internet. Please try again later, or ask your admin to check the lyrics server.",
    ];
  }
  if (/abort/i.test(text) || (error as any)?.name === "AbortError") {
    return [
      "Request timed out",
      "The server took too long to answer. Please try again.",
    ];
  }
  if (/network request failed|failed to fetch|network error/i.test(text)) {
    return [OFFLINE_TITLE, offlineHint];
  }
  return ["Something went wrong", plainMessage((error as any)?.message, "Please try again in a little while.")];
}
