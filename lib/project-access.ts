import { db } from "@/lib/db";

import {
  DefinitionSchema,
  type AppDefinition
} from "@/lib/model";

export interface ExportableProject {
  id: string;
  name: string;
  revision: number;
  definition: AppDefinition;
}

export class ProjectAccessError extends Error {
  constructor(
    message: string,
    public status: number
  ) {
    super(message);
    this.name = "ProjectAccessError";
  }
}

export async function loadExportableProject(
  id: string,
  revision: number
): Promise<ExportableProject> {
  const project = await db.project.findUnique({
    where: { id }
  });

  if (!project) {
    throw new ProjectAccessError(
      "Project not found.",
      404
    );
  }

  if (project.revision !== revision) {
    throw new ProjectAccessError(
      "This project has changed. Reload the editor before exporting.",
      409
    );
  }

  const validation = DefinitionSchema.safeParse(
    project.definition
  );

  if (!validation.success) {
    throw new ProjectAccessError(
      "The saved project contains invalid components or workflows.",
      422
    );
  }

  return {
    id: project.id,
    name: project.name,
    revision: project.revision,
    definition: validation.data
  };
}

export function projectSlug(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80)
      .replace(/-+$/g, "") || "zyntax-app"
  );
}
