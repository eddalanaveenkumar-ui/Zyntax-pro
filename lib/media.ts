import { createHash } from "node:crypto";

import {
  mkdir,
  readFile,
  writeFile
} from "node:fs/promises";

import path from "node:path";

import { AssetSchema } from "./model";

export const MEDIA_DIRECTORY = path.join(
  process.cwd(),
  "storage",
  "media"
);

export const mediaTypes: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  mp4: "video/mp4",
  webm: "video/webm",
  mp3: "audio/mpeg",
  wav: "audio/wav"
};

export function detectMediaType(
  buffer: Buffer
): string | null {
  if (buffer.length < 12) {
    return null;
  }

  if (
    buffer
      .subarray(0, 8)
      .equals(Buffer.from("89504e470d0a1a0a", "hex"))
  ) {
    return "png";
  }

  if (
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return "jpg";
  }

  const signature = buffer.toString("ascii", 0, 4);

  if (
    signature === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "webp";
  }

  if (
    buffer.toString("ascii", 0, 6) === "GIF89a" ||
    buffer.toString("ascii", 0, 6) === "GIF87a"
  ) {
    return "gif";
  }

  if (
    buffer.toString("ascii", 4, 8) === "ftyp" &&
    [
      "isom",
      "iso2",
      "mp41",
      "mp42",
      "avc1",
      "M4V "
    ].includes(buffer.toString("ascii", 8, 12))
  ) {
    return "mp4";
  }

  if (
    buffer
      .subarray(0, 4)
      .equals(Buffer.from("1a45dfa3", "hex")) &&
    buffer.subarray(0, 512).includes(Buffer.from("webm"))
  ) {
    return "webm";
  }

  if (
    buffer.toString("ascii", 0, 3) === "ID3" ||
    (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0)
  ) {
    return "mp3";
  }

  if (
    signature === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WAVE"
  ) {
    return "wav";
  }

  return null;
}

export async function storeMedia(buffer: Buffer) {
  const extension = detectMediaType(buffer);

  if (!extension) {
    throw new Error("UNSUPPORTED_MEDIA");
  }

  const type = mediaTypes[extension];

  const maxSize = type.startsWith("image/")
    ? 10 * 1024 * 1024
    : 50 * 1024 * 1024;

  if (buffer.length > maxSize) {
    throw new Error("MEDIA_TOO_LARGE");
  }

  const hash = createHash("sha256")
    .update(buffer)
    .digest("hex");

  const filename = `${hash}.${extension}`;

  await mkdir(MEDIA_DIRECTORY, {
    recursive: true
  });

  try {
    await writeFile(
      path.join(MEDIA_DIRECTORY, filename),
      buffer,
      { flag: "wx" }
    );
  } catch (error) {
    if (
      (error as NodeJS.ErrnoException).code !== "EEXIST"
    ) {
      throw error;
    }
  }

  return {
    filename,
    type,
    size: buffer.length
  };
}

export async function readMedia(filename: string) {
  const valid = AssetSchema.parse(filename);

  return readFile(path.join(MEDIA_DIRECTORY, valid));
}
