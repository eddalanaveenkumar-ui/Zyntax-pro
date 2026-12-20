import { NextResponse } from "next/server";

import { z } from "zod";

import {
  GitSettingsSchema,
  GitServiceError,
  pushProjectToGitHub,
  testGitConnection
} from "@/lib/git-service";

import {
  loadExportableProject,
  ProjectAccessError
} from "@/lib/project-access";

import {
  generateProjectFiles
} from "@/lib/export-project";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

const RequestSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("test"),

    settings: GitSettingsSchema
  }).strict(),

  z.object({
    action: z.literal("push"),

    projectId: z.string().uuid(),

    revision: z.number().int().positive(),

    settings: GitSettingsSchema,

    commitMessage: z
      .string()
      .trim()
      .min(1)
      .max(200)
      .refine(
        (value) => !/[\r\n\u0000]/.test(value),
        "Use a single-line commit message."
      )
  }).strict()
]);

function fail(error: string, status: number) {
  return NextResponse.json(
    { error },
    {
      status,

      headers: {
        "Cache-Control": "no-store"
      }
    }
  );
}

/**
 * Returns the configured local origin plus its loopback alias
 * (127.0.0.1 <-> localhost on the same port), or null when the
 * configured value is not a plain local HTTP origin.
 */
function allowedLocalOrigins(
  configured: string
): Set<string> | null {
  if (
    !/^http:\/\/(?:127\.0\.0\.1|localhost):\d{1,5}$/.test(
      configured
    )
  ) {
    return null;
  }

  const origins = new Set<string>([configured]);

  const alias = new URL(configured);
  alias.hostname =
    alias.hostname === "127.0.0.1"
      ? "localhost"
      : "127.0.0.1";

  origins.add(alias.origin);

  return origins;
}

export async function POST(request: Request) {
  if (process.env.ZYNTAX_ENABLE_GIT !== "true") {
    return fail(
      "Git integration is disabled. Enable ZYNTAX_ENABLE_GIT in .env.",
      403
    );
  }

  const allowedOrigin =
    process.env.ZYNTAX_LOCAL_ORIGIN ??
    "http://127.0.0.1:3000";

  const allowedOrigins = allowedLocalOrigins(allowedOrigin);

  const requestOrigin = request.headers.get("origin");
  const requestHost = request.headers.get("host");

  if (
    !allowedOrigins ||
    !requestOrigin ||
    !allowedOrigins.has(requestOrigin) ||
    requestHost !== new URL(requestOrigin).host
  ) {
    return fail(
      "Git operations are available only from the configured local Zyntax origin.",
      403
    );
  }

  if (
    request.headers
      .get("content-type")
      ?.split(";")[0]
      .trim() !== "application/json"
  ) {
    return fail("Expected a JSON request.", 415);
  }

  let body: unknown;

  try {
    const text = await request.text();

    if (text.length > 4096) {
      return fail("Request is too large.", 413);
    }

    body = JSON.parse(text);
  } catch {
    return fail("Malformed request.", 400);
  }

  const parsed = RequestSchema.safeParse(body);

  if (!parsed.success) {
    return fail(
      parsed.error.issues[0]?.message ??
        "Invalid Git settings.",
      400
    );
  }

  try {
    const data = parsed.data;

    if (data.action === "test") {
      const result = await testGitConnection(
        data.settings
      );

      return NextResponse.json(result);
    }

    const project = await loadExportableProject(
      data.projectId,
      data.revision
    );

    const files = await generateProjectFiles(
      project
    );

    const result = await pushProjectToGitHub(
      project.id,
      files,
      data.settings,
      data.commitMessage
    );

    return NextResponse.json(result);
  } catch (error) {
    if (
      error instanceof GitServiceError ||
      error instanceof ProjectAccessError
    ) {
      return fail(error.message, error.status);
    }

    return fail(
      "Unable to complete the Git operation.",
      500
    );
  }
}
