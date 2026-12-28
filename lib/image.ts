import { resolveMedia } from "@/lib/audio";

type WithImage = { image?: string | null; thumbnail_url?: string | null } | null | undefined;

/** The song's small thumbnail for on-screen photos, its full picture if there is none, else the placeholder. */
export function songImage(song: WithImage) {
  const uri = resolveMedia(song?.thumbnail_url) || resolveMedia(song?.image);
  return uri ? { uri } : require("../assets/images/user.png");
}
