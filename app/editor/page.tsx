"use client";

import { useEffect, useState } from "react";

import Editor from "@/components/Editor";
import { errorMessage, readProject } from "@/lib/api";
import type { StoredProject } from "@/lib/model";

export default function EditorPage() {
  const [project, setProject] = useState<StoredProject | null>(
    null
  );

  const [pageKey, setPageKey] = useState<string>();
  const [error, setError] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);

    const id = params.get("id");

    if (!id) {
      setError("A project ID is required.");
      return;
    }

    setPageKey(params.get("page") ?? undefined);

    let active = true;

    readProject(id)
      .then((project) => {
        if (active) setProject(project);
      })
      .catch((error) => {
        if (active) setError(errorMessage(error));
      });

    return () => {
      active = false;
    };
  }, []);

  if (error) {
    return (
      <main className="center-state">
        <div className="space-y-4">
          <p role="alert" className="error-text">
            {error}
          </p>
          <a className="btn-secondary" href="/">
            Back to dashboard
          </a>
        </div>
      </main>
    );
  }

  if (!project) {
    return (
      <main className="center-state">
        Loading editor…
      </main>
    );
  }

  return (
    <Editor
      initial={project}
      initialPage={pageKey}
    />
  );
}
