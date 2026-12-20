import { NextResponse } from "next/server";
import { z } from "zod";

import {
  loadExportableProject,
  projectSlug,
  ProjectAccessError
} from "@/lib/project-access";

import {
  generateProjectZip
} from "@/lib/export-project";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

const ExportSchema = z.object({
  projectId: z.string().uuid(),

  revision: z.number().int().positive()
}).strict();

function requestOrigin(request: Request): string {
  const host = request.headers.get("host");
  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    .trim()
    .toLowerCase();

  if (host) {
    const protocol =
      forwardedProto === "https" || forwardedProto === "http"
        ? forwardedProto
        : new URL(request.url).protocol.replace(":", "");

    return `${protocol}://${host}`.toLowerCase();
  }

  return new URL(request.url).origin.toLowerCase();
}

export async function POST(request: Request) {
  if (
    !request.headers
      .get("content-type")
      ?.startsWith("application/json")
  ) {
    return NextResponse.json(
      { error: "Expected JSON." },
      { status: 415 }
    );
  }

  const origin = request.headers.get("origin");

  if (
    origin &&
    origin.toLowerCase() !== requestOrigin(request)
  ) {
    return NextResponse.json(
      { error: "Cross-origin requests are not allowed." },
      { status: 403 }
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request." },
      { status: 400 }
    );
  }

  const parsed = ExportSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid project ID or revision." },
      { status: 400 }
    );
  }

  try {
    const project = await loadExportableProject(
      parsed.data.projectId,
      parsed.data.revision
    );

    const zip = await generateProjectZip(project);

    const filename = `${projectSlug(
      project.name
    )}.zip`;

    return new NextResponse(new Uint8Array(zip), {
      headers: {
        "Content-Type": "application/zip",

        "Content-Disposition":
          `attachment; filename="${filename}"`,

        "Content-Length": String(zip.byteLength),

        "Cache-Control": "no-store",

        "X-Content-Type-Options": "nosniff"
      }
    });
  } catch (error) {
    if (error instanceof ProjectAccessError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }

    return NextResponse.json(
      {
        error:
          "Unable to generate the ZIP. Check the export template installation."
      },
      { status: 500 }
    );
  }
}
