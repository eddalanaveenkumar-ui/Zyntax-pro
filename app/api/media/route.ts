import { NextResponse } from "next/server";

import { storeMedia } from "@/lib/media";

export const runtime = "nodejs";

const MAX_SIZE = 50 * 1024 * 1024;

function isAllowedOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");

  if (!origin || !host) return false;

  let parsed: URL;

  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }

  if (
    parsed.protocol !== "http:" &&
    parsed.protocol !== "https:"
  ) {
    return false;
  }

  if (parsed.host === host) return true;

  /*
   * Accept the loopback alias on the same port so uploads
   * work from both 127.0.0.1 and localhost.
   */
  const loopback = /^(127\.0\.0\.1|localhost)$/;

  return (
    loopback.test(parsed.hostname) &&
    loopback.test(host.replace(/:\d+$/, "")) &&
    (parsed.port || "80") ===
      (host.match(/:(\d+)$/)?.[1] || "80")
  );
}

export async function POST(request: Request) {
  if (!isAllowedOrigin(request)) {
    return NextResponse.json(
      { error: "Invalid upload origin." },
      { status: 403 }
    );
  }

  if (
    request.headers.get("content-type") !==
    "application/octet-stream"
  ) {
    return NextResponse.json(
      { error: "Expected a binary media upload." },
      { status: 415 }
    );
  }

  const reader = request.body?.getReader();

  if (!reader) {
    return NextResponse.json(
      { error: "No file received." },
      { status: 400 }
    );
  }

  try {
    let size = 0;

    const chunks: Buffer[] = [];

    while (true) {
      const { value, done } = await reader.read();

      if (done) break;

      size += value.byteLength;

      if (size > MAX_SIZE) {
        await reader.cancel();

        return NextResponse.json(
          { error: "Maximum upload size is 50 MB." },
          { status: 413 }
        );
      }

      chunks.push(Buffer.from(value));
    }

    const media = await storeMedia(Buffer.concat(chunks));

    return NextResponse.json(media, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "";

    if (message === "UNSUPPORTED_MEDIA") {
      return NextResponse.json(
        { error: "Unsupported media format." },
        { status: 415 }
      );
    }

    if (message === "MEDIA_TOO_LARGE") {
      return NextResponse.json(
        {
          error:
            "Images must be under 10 MB. Audio and video must be under 50 MB."
        },
        { status: 413 }
      );
    }

    return NextResponse.json(
      { error: "Unable to store media." },
      { status: 500 }
    );
  }
}
