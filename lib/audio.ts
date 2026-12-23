// The server stores uploads as a path such as /media/songs/audio/x.mp3 on this host.
const MEDIA_HOST = "https://api.bcmmovement.in";

/** The playable audio link of a song (empty when the song has no audio). */
export function resolveAudio(song: { audio_url?: string | null }): {
  url: string;
} {
  const own = String(song?.audio_url ?? "").trim();
  if (/^https?:\/\//i.test(own)) return { url: own };
  return { url: own.startsWith("/media/") ? MEDIA_HOST + own : "" };
}

export const hasAudio = (song: { audio_url?: string | null }) =>
  !!resolveAudio(song).url;
