import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { DefinitionSchema, NameSchema, formatValidationError, newDefinition } from "@/lib/model";

export const dynamic = "force-dynamic";
const idSchema = z.string().uuid();
const revisionSchema = z.number().int().positive().max(2147483646);
const CommandSchema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("create"), name: NameSchema }).strict(),
  z.object({ op: z.literal("read"), id: idSchema }).strict(),
  z.object({ op: z.literal("rename"), id: idSchema, revision: revisionSchema, name: NameSchema }).strict(),
  z.object({ op: z.literal("save"), id: idSchema, revision: revisionSchema, definition: DefinitionSchema }).strict(),
  z.object({ op: z.literal("delete"), id: idSchema, revision: revisionSchema }).strict()
]);
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
const projectView = (row: Record<string, unknown>) => ({ id: row.id, name: row.name, revision: row.revision, updatedAt: row.updated_at, ...(row.definition ? { definition: row.definition } : {}) });

async function authorized() {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { response: fail("Sign in to access your projects.", 401) as NextResponse, supabase: null };
  return { response: null, supabase };
}

export async function GET() {
  const auth = await authorized();
  if (auth.response || !auth.supabase) return auth.response;
  const { data, error } = await auth.supabase.from("zyntax_projects").select("id,name,revision,updated_at").order("updated_at", { ascending: false });
  if (error) return fail("Unable to load projects.", 500);
  return NextResponse.json((data ?? []).map((row) => projectView(row)));
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin.toLowerCase() !== new URL(request.url).origin.toLowerCase()) return fail("Cross-origin requests are not allowed.", 403);
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return fail("Expected an application/json request.", 415);
  let raw: unknown;
  try {
    const text = await request.text();
    if (new TextEncoder().encode(text).byteLength > 4 * 1024 * 1024) return fail("Project exceeds the 4 MB request limit.", 413);
    raw = JSON.parse(text);
  } catch { return fail("Malformed JSON request.", 400); }
  const parsed = CommandSchema.safeParse(raw);
  if (!parsed.success) return fail(formatValidationError(parsed.error), 400);
  const auth = await authorized();
  if (auth.response || !auth.supabase) return auth.response;
  const supabase = auth.supabase;
  const command = parsed.data;
  if (command.op === "create") {
    const { data, error } = await supabase.from("zyntax_projects").insert({ name: command.name, owner_id: (await supabase.auth.getUser()).data.user!.id, definition: DefinitionSchema.parse(newDefinition()) }).select("*").single();
    return error ? fail("The database operation could not be completed.", 500) : NextResponse.json(projectView(data), { status: 201 });
  }
  if (command.op === "read") {
    const { data, error } = await supabase.from("zyntax_projects").select("*").eq("id", command.id).maybeSingle();
    if (error) return fail("Unable to read project.", 500);
    if (!data) return fail("Project not found.", 404);
    const definition = DefinitionSchema.safeParse(data.definition);
    if (!definition.success) return fail("The saved project definition is invalid or unsupported.", 422);
    return NextResponse.json({ ...projectView(data), definition: definition.data });
  }
  if (command.op === "rename" || command.op === "save") {
    const changes = command.op === "rename" ? { name: command.name } : { definition: command.definition };
    const { data, error } = await supabase.from("zyntax_projects").update({ ...changes, revision: command.revision + 1, updated_at: new Date().toISOString() }).eq("id", command.id).eq("revision", command.revision).select("id").maybeSingle();
    if (error) return fail("The database operation could not be completed.", 500);
    if (!data) return fail("The project changed or was deleted. Reload before continuing.", 409);
    return NextResponse.json({ revision: command.revision + 1 });
  }
  const { data, error } = await supabase.from("zyntax_projects").delete().eq("id", command.id).eq("revision", command.revision).select("id").maybeSingle();
  if (error) return fail("The database operation could not be completed.", 500);
  if (!data) return fail("The project changed or was deleted. Reload before continuing.", 409);
  return NextResponse.json({ ok: true });
}
