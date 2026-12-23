import { getDocumentAsync } from "expo-document-picker";
import { File } from "expo-file-system";

export type PickedAudio = { name: string; size: number; base64: string };

export const MAX_AUDIO_MB = 5;

function toBase64(bytes: Uint8Array) {
  let out = "";
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    out += String.fromCharCode.apply(
      null,
      Array.from(bytes.subarray(i, i + step)),
    );
  }
  return btoa(out);
}

/** Opens the phone's file picker for an mp3 and returns it as base64. Resolves to null when cancelled. */
export async function pickMp3(): Promise<PickedAudio | null> {
  const picked = await getDocumentAsync({
    type: ["audio/mpeg", "audio/mp3"],
    copyToCacheDirectory: true,
  });
  const asset = picked.canceled ? null : picked.assets[0];
  if (!asset) return null;

  // Some file managers give a name without an extension, so the file type counts too.
  const hasExtension = /\.mp3$/i.test(asset.name);
  if (!hasExtension && !/^audio\/(mpeg|mp3)$/i.test(asset.mimeType ?? ""))
    throw new Error("Please choose an .mp3 file.");
  const name = hasExtension ? asset.name : `${asset.name || "song"}.mp3`;

  const tooBig = `The file is bigger than ${MAX_AUDIO_MB} MB.`;
  if ((asset.size ?? 0) > MAX_AUDIO_MB * 1024 * 1024) throw new Error(tooBig);
  const bytes = new Uint8Array(await new File(asset.uri).arrayBuffer());
  if (bytes.length > MAX_AUDIO_MB * 1024 * 1024) throw new Error(tooBig);
  return { name, size: bytes.length, base64: toBase64(bytes) };
}
