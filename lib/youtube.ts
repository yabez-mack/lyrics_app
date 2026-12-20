// Extracts an 11-char YouTube video id from the link formats people paste:
// watch?v=, youtu.be/, /shorts/, /embed/, /live/, /v/ (or a bare id).
const ID = /^[A-Za-z0-9_-]{11}$/;

export function getYoutubeId(input?: string | null): string {
  const raw = String(input ?? "").trim();
  if (!raw) return "";
  if (ID.test(raw)) return raw;

  const url = raw.match(/^(?:https?:\/\/)?(?:[\w-]+\.)*(youtube\.com|youtube-nocookie\.com|youtu\.be)(\/[^?#]*)?(\?[^#]*)?/i);
  if (!url) return "";

  const host = url[1].toLowerCase();
  const path = url[2] ?? "";
  const query = url[3] ?? "";

  let id = "";
  if (host === "youtu.be") {
    id = path.split("/")[1] ?? "";
  } else {
    const v = query.match(/[?&]v=([^&]+)/);
    if (v) id = v[1];
    else id = path.match(/^\/(?:shorts|embed|live|v)\/([^/]+)/)?.[1] ?? "";
  }
  return ID.test(id) ? id : "";
}
