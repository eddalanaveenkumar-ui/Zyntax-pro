"use client";

import {
  useEffect,
  useState
} from "react";

interface Props {
  projectId: string;
  revision: number;
  projectName: string;
  dirty: boolean;
  saving: boolean;
}

interface Settings {
  repository: string;
  authentication: "ssh" | "https";
  branch: string;
}

const defaultSettings: Settings = {
  repository: "",
  authentication: "ssh",
  branch: "main"
};

interface GitResponse {
  connected?: boolean;
  branchExists?: boolean;
  pushed?: boolean;
  message: string;
  commit?: string;
  destination?: string;
}

export default function ProjectActions({
  projectId,
  revision,
  projectName,
  dirty,
  saving
}: Props) {
  const [open, setOpen] = useState(false);

  const [settings, setSettings] = useState<Settings>(
    defaultSettings
  );

  const [commitMessage, setCommitMessage] = useState(
    "Updated application from Zyntax"
  );

  const [busy, setBusy] = useState<
    "export" | "test" | "push" | null
  >(null);

  const [error, setError] = useState("");

  const [success, setSuccess] = useState("");

  const [connected, setConnected] = useState(false);

  const [commit, setCommit] = useState("");

  const storageKey = `zyntax:github:${projectId}`;

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);

      if (!saved) return;

      const parsed = JSON.parse(saved);

      if (
        typeof parsed.repository === "string" &&
        typeof parsed.branch === "string" &&
        ["ssh", "https"].includes(
          parsed.authentication
        )
      ) {
        setSettings({
          repository: parsed.repository,
          branch: parsed.branch,
          authentication: parsed.authentication
        });
      }
    } catch {
      // Storage may be unavailable.
    }
  }, [storageKey]);

  function updateSettings(
    changes: Partial<Settings>
  ) {
    setSettings((previous) => ({
      ...previous,
      ...changes
    }));

    setConnected(false);
    setError("");
    setSuccess("");
    setCommit("");
  }

  function rememberSettings() {
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify(settings)
      );
    } catch {
      // The operation can succeed without local storage.
    }
  }

  async function exportZip() {
    if (busy || saving) return;

    if (dirty) {
      setError(
        "Save your application before exporting."
      );

      return;
    }

    setBusy("export");
    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/export", {
        method: "POST",

        headers: {
          "Content-Type": "application/json"
        },

        body: JSON.stringify({
          projectId,
          revision
        })
      });

      if (!response.ok) {
        const data = await response.json();

        throw new Error(
          data.error ?? "Export failed."
        );
      }

      const blob = await response.blob();

      const objectUrl = URL.createObjectURL(blob);

      const disposition = response.headers.get(
        "Content-Disposition"
      );

      const filename =
        disposition?.match(
          /filename="([a-z0-9-]+\.zip)"/
        )?.[1] ?? "zyntax-application.zip";

      const link = document.createElement("a");

      link.href = objectUrl;
      link.download = filename;

      document.body.appendChild(link);

      link.click();

      link.remove();

      window.setTimeout(() => {
        URL.revokeObjectURL(objectUrl);
      }, 1000);

      setSuccess("Project ZIP generated.");
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Unable to export project."
      );
    } finally {
      setBusy(null);
    }
  }

  async function gitRequest(
    action: "test" | "push"
  ) {
    if (busy) return;

    if (!settings.repository.trim()) {
      setError("Enter a GitHub repository.");
      return;
    }

    if (action === "push") {
      if (dirty || saving) {
        setError(
          "Save your application before pushing."
        );

        return;
      }

      if (
        !window.confirm(
          `Push "${projectName}" to ${settings.repository}, branch ${settings.branch}?\n\nGenerated files in zyntax/${projectId}/ will be updated.`
        )
      ) {
        return;
      }
    }

    setBusy(action);
    setError("");
    setSuccess("");
    setCommit("");

    try {
      const response = await fetch("/api/github", {
        method: "POST",

        headers: {
          "Content-Type": "application/json"
        },

        body: JSON.stringify(
          action === "test"
            ? {
                action,
                settings
              }
            : {
                action,

                projectId,
                revision,

                settings,

                commitMessage
              }
        )
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error ?? "Git operation failed."
        );
      }

      const result = data as GitResponse;

      setSuccess(result.message);

      setConnected(true);

      if (result.commit) {
        setCommit(result.commit);
      }

      rememberSettings();
    } catch (error) {
      setConnected(false);

      setError(
        error instanceof Error
          ? error.message
          : "Unable to complete Git operation."
      );
    } finally {
      setBusy(null);
    }
  }

  function disconnect() {
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // Local storage is optional.
    }

    setSettings(defaultSettings);
    setConnected(false);
    setSuccess("");
    setError("");
    setCommit("");
  }

  return (
    <>
      <button
        type="button"
        className="btn-secondary gap-2"
        onClick={exportZip}
        disabled={busy !== null || saving}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path d="M12 3v12" />
          <path d="m7 10 5 5 5-5" />
          <path d="M4 16v5h16v-5" />
        </svg>

        {busy === "export"
          ? "Exporting…"
          : "Export ZIP"}
      </button>

      <button
        type="button"
        className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        disabled={busy !== null}
        onClick={() => {
          setError("");
          setSuccess("");
          setCommit("");
          setOpen(true);
        }}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <circle cx="6" cy="6" r="3" />
          <circle cx="6" cy="18" r="3" />
          <circle cx="18" cy="6" r="3" />
          <path d="M6 9v6M18 9c0 6-12 0-12 6" />
        </svg>

        GitHub

        {connected && (
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
        )}
      </button>

      {!open && (error || success) && (
        <div
          role={error ? "alert" : "status"}
          className={[
            "fixed right-5 top-20 z-50 max-w-sm rounded-lg border px-5 py-4 text-sm shadow-lg",

            error
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-700"
          ].join(" ")}
        >
          {error || success}

          <button
            type="button"
            className="ml-4 font-bold"
            onClick={() => {
              setError("");
              setSuccess("");
            }}
          >
            ×
          </button>
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/40 p-5 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="github-title"
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-start justify-between border-b p-6">
              <div>
                <h2
                  id="github-title"
                  className="text-xl font-semibold"
                >
                  Connect to GitHub
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Push the generated application using
                  your local Git installation.
                </p>
              </div>

              <button
                type="button"
                aria-label="Close GitHub dialog"
                disabled={busy !== null}
                className="text-2xl text-slate-400"
                onClick={() => setOpen(false)}
              >
                ×
              </button>
            </div>

            <div className="space-y-5 p-6">
              <label className="property">
                GitHub repository

                <input
                  className="field"
                  placeholder="username/my-application"
                  value={settings.repository}
                  disabled={busy !== null}
                  maxLength={140}
                  onChange={(event) =>
                    updateSettings({
                      repository: event.target.value
                    })
                  }
                />

                <span className="text-xs font-normal text-slate-500">
                  Enter owner/repository, not a full
                  URL or access token.
                </span>
              </label>

              <div className="grid grid-cols-2 gap-4">
                <label className="property">
                  Authentication

                  <select
                    className="field"
                    value={settings.authentication}
                    disabled={busy !== null}
                    onChange={(event) =>
                      updateSettings({
                        authentication: event.target
                          .value as "ssh" | "https"
                      })
                    }
                  >
                    <option value="ssh">
                      SSH
                    </option>

                    <option value="https">
                      HTTPS
                    </option>
                  </select>
                </label>

                <label className="property">
                  Branch

                  <input
                    className="field"
                    value={settings.branch}
                    disabled={busy !== null}
                    maxLength={100}
                    onChange={(event) =>
                      updateSettings({
                        branch: event.target.value
                      })
                    }
                  />
                </label>
              </div>

              <label className="property">
                Commit message

                <input
                  className="field"
                  value={commitMessage}
                  disabled={busy !== null}
                  maxLength={200}
                  onChange={(event) =>
                    setCommitMessage(
                      event.target.value
                    )
                  }
                />
              </label>

              <div className="rounded-lg border bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Destination folder
                </p>

                <code className="mt-2 block break-all text-sm text-slate-700">
                  zyntax/{projectId}/
                </code>

                <p className="mt-2 text-xs text-slate-500">
                  Only generated application files
                  will be updated.
                </p>
              </div>

              {dirty && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700">
                  Save your project before pushing changes.
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                >
                  {error}
                </div>
              )}

              {success && (
                <div
                  role="status"
                  className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700"
                >
                  {success}

                  {commit && (
                    <a
                      className="mt-2 block font-medium underline"
                      href={`https://github.com/${settings.repository}/commit/${commit}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      View commit {commit.slice(0, 8)} ↗
                    </a>
                  )}
                </div>
              )}

              <div className="rounded-lg bg-indigo-50 p-3 text-xs leading-5 text-indigo-700">
                Zyntax uses your existing Git
                authentication. No GitHub API key is
                stored by Zyntax.
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t p-6">
              <button
                type="button"
                className="text-sm text-red-600"
                onClick={disconnect}
                disabled={busy !== null}
              >
                Disconnect
              </button>

              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={busy !== null}
                  onClick={() =>
                    void gitRequest("test")
                  }
                >
                  {busy === "test"
                    ? "Testing…"
                    : "Test connection"}
                </button>

                <button
                  type="button"
                  className="btn-primary"
                  disabled={
                    busy !== null ||
                    dirty ||
                    saving ||
                    !settings.repository.trim() ||
                    !commitMessage.trim()
                  }
                  onClick={() =>
                    void gitRequest("push")
                  }
                >
                  {busy === "push"
                    ? "Pushing…"
                    : "Push changes"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
