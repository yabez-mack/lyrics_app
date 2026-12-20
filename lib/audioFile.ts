import { File } from "expo-file-system";

export type PickedAudio = { name: string; size: number; base64: string };

export const MAX_AUDIO_MB = 25;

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
  const picked = await File.pickFileAsync({
    mimeTypes: ["audio/mpeg", "audio/mp3"],
  });
  if (picked.canceled || !picked.result) return null;
  const file = picked.result as File;
  const name = file.name || "song.mp3";
  if (!/\.mp3$/i.test(name)) throw new Error("Please choose an .mp3 file.");
  const size = file.size ?? 0;
  if (size > MAX_AUDIO_MB * 1024 * 1024)
    throw new Error(`The file is bigger than ${MAX_AUDIO_MB} MB.`);
  const bytes = new Uint8Array(await file.arrayBuffer());
  return { name, size: bytes.length, base64: toBase64(bytes) };
}
