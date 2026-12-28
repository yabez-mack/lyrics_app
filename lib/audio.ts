// The server stores uploads as a path such as /media/songs/audio/x.mp3 on this host.
const MEDIA_HOST = "https://api.bcmmovement.in";

/** A full web link for a media value from the server (empty when there is none). */
export function resolveMedia(value: unknown): string {
  const own = String(value ?? "").trim();
  if (/^https?:\/\//i.test(own)) return own;
  return own.startsWith("/media/") ? MEDIA_HOST + own : "";
}

/** The playable audio link of a song (empty when the song has no audio). */
export function resolveAudio(song: { audio_url?: string | null }): {
  url: string;
} {
  return { url: resolveMedia(song?.audio_url) };
}

export const hasAudio = (song: { audio_url?: string | null }) =>
  !!resolveAudio(song).url;
