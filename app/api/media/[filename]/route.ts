import { createReadStream } from "node:fs";

import { stat } from "node:fs/promises";

import { Readable } from "node:stream";

import path from "node:path";

import { AssetSchema } from "@/lib/model";

import {
  MEDIA_DIRECTORY,
  mediaTypes
} from "@/lib/media";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  context: {
    params: Promise<{ filename: string }>;
  }
) {
  const { filename } = await context.params;

  const parsed = AssetSchema.safeParse(filename);

  if (!parsed.success) {
    return new Response("Invalid media reference", {
      status: 400
    });
  }

  try {
    const filePath = path.join(MEDIA_DIRECTORY, filename);

    const file = await stat(filePath);

    if (!file.isFile()) {
      return new Response("Media unavailable", {
        status: 404
      });
    }

    const extension = filename.split(".").pop()!;

    const contentType = mediaTypes[extension];

    const headers = new Headers({
      "Content-Type": contentType,
      "Accept-Ranges": "bytes",
      "Cache-Control":
        "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox"
    });

    const range = request.headers.get("range");

    let start = 0;

    let end = file.size - 1;

    let status = 200;

    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);

      if (!match || (!match[1] && !match[2])) {
        return new Response(null, {
          status: 416,
          headers: {
            "Content-Range": `bytes */${file.size}`
          }
        });
      }

      if (!match[1]) {
        const suffix = Number(match[2]);

        start = Math.max(0, file.size - suffix);
      } else {
        start = Number(match[1]);

        if (match[2]) {
          end = Math.min(Number(match[2]), file.size - 1);
        }
      }

      if (
        !Number.isSafeInteger(start) ||
        !Number.isSafeInteger(end) ||
        start < 0 ||
        start > end ||
        start >= file.size
      ) {
        return new Response(null, {
          status: 416,
          headers: {
            "Content-Range": `bytes */${file.size}`
          }
        });
      }

      status = 206;

      headers.set(
        "Content-Range",
        `bytes ${start}-${end}/${file.size}`
      );
    }

    headers.set(
      "Content-Length",
      String(end - start + 1)
    );

    const stream = createReadStream(filePath, {
      start,
      end
    });

    return new Response(
      Readable.toWeb(stream) as ReadableStream,
      {
        status,
        headers
      }
    );
  } catch {
    return new Response("Media not found", {
      status: 404
    });
  }
}
