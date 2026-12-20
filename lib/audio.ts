/** The playable audio link of a song (empty when the song has no audio). */
export function resolveAudio(song: { audio_url?: string | null }): {
  url: string;
} {
  const own = String(song?.audio_url ?? "").trim();
  return { url: /^https?:\/\//i.test(own) ? own : "" };
}

export const hasAudio = (song: { audio_url?: string | null }) =>
  !!resolveAudio(song).url;
