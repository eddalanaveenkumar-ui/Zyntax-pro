import type {
  ProjectSummary,
  StoredProject
} from "./model";

async function request<T>(options?: RequestInit): Promise<T> {
  const response = await fetch("/api/projects", {
    cache: "no-store",
    ...options
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error ?? "The request failed.");
  }

  return data as T;
}

export function listProjects() {
  return request<ProjectSummary[]>();
}

export function command<T>(body: unknown) {
  return request<T>({
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });
}

export function readProject(id: string) {
  return command<StoredProject>({
    op: "read",
    id
  });
}

export function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "An unexpected error occurred.";
}
