"use client";

import { useEffect, useState } from "react";

import {
  command,
  errorMessage,
  listProjects
} from "@/lib/api";

import type {
  ProjectSummary,
  StoredProject
} from "@/lib/model";

export default function Dashboard() {
  const [projects, setProjects] = useState<ProjectSummary[]>(
    []
  );

  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");

    try {
      setProjects(await listProjects());
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function create() {
    if (!name.trim() || busy) return;

    setBusy(true);
    setError("");

    try {
      const project = await command<StoredProject>({
        op: "create",
        name
      });

      window.location.assign(`/editor?id=${project.id}`);
    } catch (error) {
      setError(errorMessage(error));
      setBusy(false);
    }
  }

  async function rename(project: ProjectSummary) {
    const name = window.prompt(
      "New project name",
      project.name
    );

    if (name === null) return;

    setBusy(true);
    setError("");

    try {
      await command({
        op: "rename",
        id: project.id,
        revision: project.revision,
        name
      });

      await load();
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function remove(project: ProjectSummary) {
    if (
      !window.confirm(
        `Permanently delete "${project.name}" and all of its pages?`
      )
    ) {
      return;
    }

    setBusy(true);
    setError("");

    try {
      await command({
        op: "delete",
        id: project.id,
        revision: project.revision
      });

      setProjects((current) =>
        current.filter((item) => item.id !== project.id)
      );
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <span className="text-xl font-bold tracking-tight text-indigo-600">
            Zyntax
          </span>

          <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700">
            Local development
          </span>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-6 py-12">
        <h1 className="text-3xl font-bold tracking-tight">
          Your projects
        </h1>

        <p className="mt-2 text-slate-500">
          Build applications visually, one component at a time.
        </p>

        <form
          className="my-8 flex max-w-xl gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void create();
          }}
        >
          <input
            className="field"
            placeholder="Project name"
            aria-label="Project name"
            value={name}
            required
            maxLength={100}
            onChange={(event) => setName(event.target.value)}
          />

          <button
            type="submit"
            className="btn-primary shrink-0"
            disabled={busy || !name.trim()}
          >
            Create project
          </button>
        </form>

        {error && (
          <div
            role="alert"
            className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            {error}

            <button
              type="button"
              className="ml-3 underline"
              onClick={() => void load()}
            >
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <p className="text-slate-500">Loading projects…</p>
        ) : projects.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed bg-white p-16 text-center">
            <h2 className="font-semibold">No projects yet</h2>

            <p className="mt-2 text-sm text-slate-500">
              Create a project above to start building.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => (
              <article
                key={project.id}
                className="overflow-hidden rounded-xl border bg-white shadow-sm"
              >
                <div className="flex h-32 items-center justify-center bg-gradient-to-br from-indigo-50 to-slate-100">
                  <div className="w-28 space-y-2 rounded-md border bg-white p-3 shadow-sm">
                    <div className="h-2 w-12 rounded bg-indigo-300" />
                    <div className="h-1.5 rounded bg-slate-200" />
                    <div className="h-1.5 w-16 rounded bg-slate-200" />
                    <div className="h-5 w-10 rounded bg-indigo-500" />
                  </div>
                </div>

                <div className="p-5">
                  <h2 className="truncate font-semibold">
                    {project.name}
                  </h2>

                  <p className="mt-1 text-xs text-slate-500">
                    Updated{" "}
                    {new Date(project.updatedAt).toLocaleString()}
                  </p>

                  <div className="mt-5 flex flex-wrap gap-2">
                    <a
                      href={`/editor?id=${project.id}`}
                      className="btn-primary"
                    >
                      Open
                    </a>

                    <button
                      type="button"
                      className="btn-secondary"
                      disabled={busy}
                      onClick={() => void rename(project)}
                    >
                      Rename
                    </button>

                    <button
                      type="button"
                      className="btn-danger"
                      disabled={busy}
                      onClick={() => void remove(project)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
