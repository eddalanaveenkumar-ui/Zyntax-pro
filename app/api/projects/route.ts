import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";

import { db } from "@/lib/db";

import {
  DefinitionSchema,
  NameSchema,
  formatValidationError,
  newDefinition
} from "@/lib/model";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const id = z.string().uuid();
const revision = z.number().int().positive().max(2147483646);

const CommandSchema = z.discriminatedUnion("op", [
  z.object({
    op: z.literal("create"),
    name: NameSchema
  }).strict(),

  z.object({
    op: z.literal("read"),
    id
  }).strict(),

  z.object({
    op: z.literal("rename"),
    id,
    revision,
    name: NameSchema
  }).strict(),

  z.object({
    op: z.literal("save"),
    id,
    revision,
    definition: DefinitionSchema
  }).strict(),

  z.object({
    op: z.literal("delete"),
    id,
    revision
  }).strict()
]);

function fail(message: string, status: number) {
  return NextResponse.json(
    { error: message },
    { status }
  );
}

function conflict() {
  return fail(
    "The project changed or was deleted. Reload before continuing.",
    409
  );
}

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

const MAX_BODY_BYTES = 4 * 1024 * 1024;

async function readBody(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();

  if (!reader) throw new Error("INVALID_BODY");

  let bytes = 0;
  let body = "";
  const decoder = new TextDecoder();

  while (true) {
    const { value, done } = await reader.read();

    if (done) break;

    bytes += value.byteLength;

    if (bytes > MAX_BODY_BYTES) {
      await reader.cancel();
      throw new Error("TOO_LARGE");
    }

    body += decoder.decode(value, { stream: true });
  }

  body += decoder.decode();

  return JSON.parse(body);
}

export async function GET() {
  try {
    const projects = await db.project.findMany({
      select: {
        id: true,
        name: true,
        revision: true,
        updatedAt: true
      },
      orderBy: { updatedAt: "desc" }
    });

    return NextResponse.json(projects);
  } catch {
    return fail("Unable to load projects.", 500);
  }
}

export async function POST(request: Request) {
  const contentType = request.headers
    .get("content-type")
    ?.split(";")[0]
    .trim()
    .toLowerCase();

  if (contentType !== "application/json") {
    return fail("Expected an application/json request.", 415);
  }

  const origin = request.headers.get("origin");

  if (origin && origin.toLowerCase() !== requestOrigin(request)) {
    return fail("Cross-origin requests are not allowed.", 403);
  }

  let body: unknown;

  try {
    body = await readBody(request);
  } catch (error) {
    if (error instanceof Error && error.message === "TOO_LARGE") {
      return fail("Project exceeds the 4 MB request limit.", 413);
    }

    return fail("Malformed JSON request.", 400);
  }

  const parsed = CommandSchema.safeParse(body);

  if (!parsed.success) {
    return fail(formatValidationError(parsed.error), 400);
  }

  const command = parsed.data;

  try {
    switch (command.op) {
      case "create": {
        const definition = DefinitionSchema.parse(newDefinition());

        const project = await db.project.create({
          data: {
            name: command.name,
            definition: definition as Prisma.InputJsonValue
          }
        });

        return NextResponse.json(project, { status: 201 });
      }

      case "read": {
        const project = await db.project.findUnique({
          where: { id: command.id }
        });

        if (!project) {
          return fail("Project not found.", 404);
        }

        const definition = DefinitionSchema.safeParse(
          project.definition
        );

        if (!definition.success) {
          return fail(
            "The saved project definition is invalid or unsupported.",
            422
          );
        }

        return NextResponse.json({
          ...project,
          definition: definition.data
        });
      }

      case "rename":
      case "save": {
        const updated = await db.project.updateMany({
          where: {
            id: command.id,
            revision: command.revision
          },
          data: {
            ...(command.op === "save"
              ? {
                  definition:
                    command.definition as Prisma.InputJsonValue
                }
              : { name: command.name }),
            revision: { increment: 1 }
          }
        });

        if (updated.count !== 1) return conflict();

        return NextResponse.json({
          revision: command.revision + 1
        });
      }

      case "delete": {
        const removed = await db.project.deleteMany({
          where: {
            id: command.id,
            revision: command.revision
          }
        });

        if (removed.count !== 1) return conflict();

        return NextResponse.json({ ok: true });
      }
    }
  } catch {
    return fail("The database operation could not be completed.", 500);
  }
}
