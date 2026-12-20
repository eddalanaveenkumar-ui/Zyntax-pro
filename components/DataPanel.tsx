"use client";

import { useState } from "react";

import {
  ApiSchema,
  formatValidationError,
  defaultAuthSettings,
  type ApiConfig,
  type AuthSettings,
  type PageDefinition,
  type UiVariable
} from "@/lib/model";

interface Props {
  apis: ApiConfig[];
  variables: UiVariable[];
  auth?: AuthSettings;
  pages: PageDefinition[];
  onChangeApis: (apis: ApiConfig[]) => void;
  onChangeVariables: (variables: UiVariable[]) => void;
  onChangeAuth: (auth: AuthSettings) => void;
}

interface KeyValue {
  key: string;
  value: string;
}

interface Draft {
  key: string;
  name: string;
  method: ApiConfig["method"];
  url: string;
  authentication: "none" | "cookie" | "bearer";
  trigger: ApiConfig["trigger"];
  timeoutMs: number;
  headers: KeyValue[];
  query: KeyValue[];
  body: string;
}

function emptyDraft(existingNames: string[]): Draft {
  let name = "getItems";
  let index = 2;

  while (existingNames.includes(name)) {
    name = `getItems${index}`;
    index++;
  }

  return {
    key: crypto.randomUUID(),
    name,
    method: "GET",
    url: "https://api.example.com/items",
    authentication: "none",
    trigger: "pageLoad",
    timeoutMs: 15000,
    headers: [],
    query: [],
    body: ""
  };
}

function KeyValueRows({
  label,
  rows,
  onChange
}: {
  label: string;
  rows: KeyValue[];
  onChange: (rows: KeyValue[]) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-600">
          {label}
        </span>

        <button
          type="button"
          className="text-xs text-indigo-600"
          onClick={() =>
            onChange([...rows, { key: "", value: "" }])
          }
        >
          + Add
        </button>
      </div>

      {rows.map((row, index) => (
        <div key={index} className="flex gap-1">
          <input
            className="field px-1.5 py-1 text-xs"
            placeholder="Name"
            value={row.key}
            onChange={(event) =>
              onChange(
                rows.map((item, rowIndex) =>
                  rowIndex === index
                    ? { ...item, key: event.target.value }
                    : item
                )
              )
            }
          />
          <input
            className="field px-1.5 py-1 text-xs"
            placeholder="Value"
            value={row.value}
            onChange={(event) =>
              onChange(
                rows.map((item, rowIndex) =>
                  rowIndex === index
                    ? { ...item, value: event.target.value }
                    : item
                )
              )
            }
          />
          <button
            type="button"
            aria-label="Remove row"
            className="px-1 text-slate-400 hover:text-red-600"
            onClick={() =>
              onChange(
                rows.filter(
                  (_, rowIndex) => rowIndex !== index
                )
              )
            }
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}

function ApiEditor({
  initial,
  apis,
  onSave,
  onCancel
}: {
  initial: Draft;
  apis: ApiConfig[];
  onSave: (api: ApiConfig) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(initial);
  const [error, setError] = useState("");
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<{
    status: number;
    ok: boolean;
    text: string;
  } | null>(null);

  const pageOptions = [
    "pageLoad",
    "buttonClick",
    "formSubmit",
    "valueChange",
    "manual"
  ] as const;

  function patch(changes: Partial<Draft>) {
    setDraft((current) => ({ ...current, ...changes }));
  }

  function save() {
    const parsed = ApiSchema.safeParse({
      key: draft.key,
      name: draft.name.trim(),
      method: draft.method,
      url: draft.url.trim(),
      authentication: draft.authentication,
      trigger: draft.trigger,
      timeoutMs: draft.timeoutMs,
      headers: draft.headers.filter(
        (row) => row.key.trim() && row.value
      ),
      query: draft.query.filter(
        (row) => row.key.trim() && row.value
      ),
      body: draft.body.trim() || undefined
    });

    if (!parsed.success) {
      setError(formatValidationError(parsed.error));
      return;
    }

    const duplicate = apis.some(
      (api) =>
        api.name === parsed.data.name &&
        api.key !== parsed.data.key
    );

    if (duplicate) {
      setError("API names must be unique.");
      return;
    }

    onSave(parsed.data);
  }

  async function test() {
    setTesting(true);
    setError("");
    setResult(null);

    const controller = new AbortController();
    const timer = window.setTimeout(
      () => controller.abort(),
      draft.timeoutMs
    );

    try {
      const url = new URL(
        draft.url.replace(
          /\{\{[^}]+\}\}/g,
          "1"
        ),
        window.location.origin
      );

      for (const row of draft.query) {
        if (row.key.trim()) {
          url.searchParams.append(row.key, row.value);
        }
      }

      const headers: Record<string, string> = {};

      for (const row of draft.headers) {
        if (row.key.trim()) headers[row.key] = row.value;
      }

      let body: string | undefined;

      if (
        draft.method !== "GET" &&
        draft.body.trim()
      ) {
        headers["Content-Type"] ??= "application/json";
        body = draft.body;
      }

      const response = await fetch(url.toString(), {
        method: draft.method,
        headers,
        body,
        credentials:
          draft.authentication === "cookie"
            ? "include"
            : "same-origin",
        signal: controller.signal
      });

      const text = await response.text();

      let pretty = text;

      try {
        pretty = JSON.stringify(JSON.parse(text), null, 2);
      } catch {
        // Keep plain text.
      }

      setResult({
        status: response.status,
        ok: response.ok,
        text: pretty.slice(0, 4000)
      });
    } catch (caught) {
      setError(
        caught instanceof Error
          ? `${caught.message}. Check the URL and CORS settings.`
          : "The request failed."
      );
    } finally {
      window.clearTimeout(timer);
      setTesting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-900/40 p-4">
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-xl border bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b px-5 py-3">
          <h3 className="font-semibold">
            {apis.some((api) => api.key === draft.key)
              ? "Edit API"
              : "Create API"}
          </h3>

          <button
            type="button"
            aria-label="Close API editor"
            onClick={onCancel}
          >
            ×
          </button>
        </div>

        <div className="space-y-3 overflow-y-auto p-5">
          <label className="property">
            Name

            <input
              className="field"
              value={draft.name}
              onChange={(event) =>
                patch({ name: event.target.value })
              }
            />
          </label>

          <div className="grid grid-cols-[110px_1fr] gap-3">
            <label className="property">
              Method

              <select
                className="field"
                value={draft.method}
                onChange={(event) =>
                  patch({
                    method: event.target
                      .value as Draft["method"]
                  })
                }
              >
                {["GET", "POST", "PUT", "PATCH", "DELETE"].map(
                  (method) => (
                    <option key={method} value={method}>
                      {method}
                    </option>
                  )
                )}
              </select>
            </label>

            <label className="property">
              URL

              <input
                className="field"
                placeholder="https://api.example.com/videos/{{route.id}}"
                value={draft.url}
                onChange={(event) =>
                  patch({ url: event.target.value })
                }
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="property">
              Authentication

              <select
                className="field"
                value={draft.authentication}
                onChange={(event) =>
                  patch({
                    authentication: event.target
                      .value as Draft["authentication"]
                  })
                }
              >
                <option value="none">None</option>
                <option value="cookie">
                  Session cookie
                </option>
                <option value="bearer">
                  Bearer token (memory)
                </option>
              </select>
            </label>

            <label className="property">
              When to run

              <select
                className="field"
                value={draft.trigger}
                onChange={(event) =>
                  patch({
                    trigger: event.target
                      .value as Draft["trigger"]
                  })
                }
              >
                {pageOptions.map((trigger) => (
                  <option key={trigger} value={trigger}>
                    {trigger === "pageLoad"
                      ? "On page load"
                      : trigger === "buttonClick"
                        ? "On button click"
                        : trigger === "formSubmit"
                          ? "On form submit"
                          : trigger === "valueChange"
                            ? "When a value changes"
                            : "Manually"}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="property">
            Timeout (ms)

            <input
              type="number"
              min={500}
              max={60000}
              step={500}
              className="field"
              value={draft.timeoutMs}
              onChange={(event) =>
                patch({
                  timeoutMs: Math.min(
                    60000,
                    Math.max(
                      500,
                      Number(event.target.value) || 15000
                    )
                  )
                })
              }
            />
          </label>

          <KeyValueRows
            label="Query parameters"
            rows={draft.query}
            onChange={(query) => patch({ query })}
          />

          <KeyValueRows
            label="Headers"
            rows={draft.headers}
            onChange={(headers) => patch({ headers })}
          />

          <label className="property">
            Request body (JSON, for POST/PUT/PATCH)

            <textarea
              className="field font-mono text-xs"
              rows={4}
              placeholder='{ "title": "New item" }'
              value={draft.body}
              onChange={(event) =>
                patch({ body: event.target.value })
              }
            />
          </label>

          <p className="text-[11px] leading-4 text-slate-400">
            Use {"{{route.id}}"}, {"{{query.v}}"},{" "}
            {"{{item.id}}"} or {"{{variableName}}"} in the URL,
            query, headers and body. Do not store private
            backend secrets in the project.
          </p>

          {error && (
            <p role="alert" className="error-text whitespace-pre-wrap">
              {error}
            </p>
          )}

          {result && (
            <div className="rounded-lg border bg-slate-50 p-3">
              <div
                className={[
                  "text-xs font-semibold",
                  result.ok ? "text-emerald-700" : "text-red-700"
                ].join(" ")}
              >
                Status: {result.status}{" "}
                {result.ok ? "OK" : "Error"}
              </div>

              <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded bg-white p-2 text-[11px] text-slate-700">
                {result.text || "(empty response)"}
              </pre>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 border-t pt-3">
            <button
              type="button"
              className="btn-secondary"
              disabled={testing}
              onClick={() => void test()}
            >
              {testing ? "Testing…" : "Test API"}
            </button>

            <div className="flex gap-2">
              <button
                type="button"
                className="btn-secondary"
                onClick={onCancel}
              >
                Cancel
              </button>

              <button
                type="button"
                className="btn-primary"
                onClick={save}
              >
                Save API
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function DataPanel({
  apis,
  variables,
  auth,
  pages,
  onChangeApis,
  onChangeVariables,
  onChangeAuth
}: Props) {
  const [editing, setEditing] = useState<Draft | null>(null);

  const settings: AuthSettings = {
    ...defaultAuthSettings,
    ...(auth ?? {})
  };

  function updateAuth(changes: Partial<AuthSettings>) {
    onChangeAuth({ ...settings, ...changes });
  }

  function addVariable() {
    let index = variables.length + 1;
    let name = `variable${index}`;

    while (variables.some((item) => item.name === name)) {
      index++;
      name = `variable${index}`;
    }

    onChangeVariables([
      ...variables,
      {
        key: crypto.randomUUID(),
        name,
        initialValue: ""
      }
    ]);
  }

  function routeSelect(
    label: string,
    value: string | undefined,
    onChange: (value: string) => void
  ) {
    return (
      <label className="property">
        {label}

        <select
          className="field"
          value={value ?? ""}
          onChange={(event) =>
            onChange(event.target.value)
          }
        >
          <option value="">Not set</option>

          {!pages.some((page) => page.route === value) &&
            value && (
              <option value={value}>{value}</option>
            )}

          {pages.map((page) => (
            <option key={page.key} value={page.route}>
              {page.name} ({page.route})
            </option>
          ))}
        </select>
      </label>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <div className="mb-1 flex items-center justify-between">
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            API connections
          </h3>
        </div>

        <div className="space-y-1">
          {apis.map((api) => (
            <div
              key={api.key}
              className="flex items-center gap-1.5 rounded-lg border bg-white px-2 py-1.5 text-xs"
            >
              <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-600">
                {api.method}
              </span>

              <span className="flex-1 truncate font-medium">
                {api.name}
              </span>

              <button
                type="button"
                aria-label={`Edit API ${api.name}`}
                className="text-slate-400 hover:text-indigo-600"
                onClick={() =>
                  setEditing({
                    key: api.key,
                    name: api.name,
                    method: api.method,
                    url: api.url,
                    authentication:
                      api.authentication ?? "none",
                    trigger: api.trigger,
                    timeoutMs: api.timeoutMs,
                    headers: api.headers ?? [],
                    query: api.query ?? [],
                    body: api.body ?? ""
                  })
                }
              >
                Edit
              </button>

              <button
                type="button"
                aria-label={`Delete API ${api.name}`}
                className="text-slate-400 hover:text-red-600"
                onClick={() => {
                  if (
                    window.confirm(
                      `Delete API "${api.name}"?`
                    )
                  ) {
                    onChangeApis(
                      apis.filter(
                        (item) => item.key !== api.key
                      )
                    );
                  }
                }}
              >
                ×
              </button>
            </div>
          ))}

          {apis.length === 0 && (
            <p className="text-xs text-slate-400">
              No APIs yet.
            </p>
          )}
        </div>

        <button
          type="button"
          className="btn-secondary mt-2 w-full"
          onClick={() =>
            setEditing(
              emptyDraft(apis.map((api) => api.name))
            )
          }
        >
          + Add API
        </button>
      </div>

      <div>
        <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          Variables
        </h3>

        <div className="space-y-1">
          {variables.map((variable, index) => (
            <div
              key={variable.key}
              className="space-y-1 rounded-lg border bg-white p-1.5"
            >
              <div className="flex gap-1">
                <input
                  className="field px-1.5 py-1 text-xs"
                  aria-label="Variable name"
                  value={variable.name}
                  onChange={(event) =>
                    onChangeVariables(
                      variables.map((item, itemIndex) =>
                        itemIndex === index
                          ? {
                              ...item,
                              name: event.target.value
                            }
                          : item
                      )
                    )
                  }
                />

                <button
                  type="button"
                  aria-label={`Delete variable ${variable.name}`}
                  className="px-1 text-slate-400 hover:text-red-600"
                  onClick={() =>
                    onChangeVariables(
                      variables.filter(
                        (_, itemIndex) =>
                          itemIndex !== index
                      )
                    )
                  }
                >
                  ×
                </button>
              </div>

              <input
                className="field px-1.5 py-1 text-xs"
                aria-label="Initial value"
                placeholder="Initial value"
                value={variable.initialValue}
                onChange={(event) =>
                  onChangeVariables(
                    variables.map((item, itemIndex) =>
                      itemIndex === index
                        ? {
                            ...item,
                            initialValue: event.target.value
                          }
                        : item
                    )
                  )
                }
              />
            </div>
          ))}

          {variables.length === 0 && (
            <p className="text-xs text-slate-400">
              No variables yet.
            </p>
          )}
        </div>

        <button
          type="button"
          className="btn-secondary mt-2 w-full"
          onClick={addVariable}
        >
          + Add variable
        </button>
      </div>

      <details className="rounded-lg border bg-white p-2">
        <summary className="cursor-pointer text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          Authentication
        </summary>

        <div className="mt-3 space-y-3">
          <label className="check">
            <input
              type="checkbox"
              checked={settings.enabled}
              onChange={(event) =>
                updateAuth({
                  enabled: event.target.checked
                })
              }
            />
            Enable authentication
          </label>

          <label className="property">
            Session type

            <select
              className="field"
              value={settings.sessionType}
              onChange={(event) =>
                updateAuth({
                  sessionType: event.target
                    .value as AuthSettings["sessionType"]
                })
              }
            >
              <option value="cookie">
                HTTP-only cookie
              </option>
              <option value="bearer">
                Bearer token (memory)
              </option>
              <option value="none">No authentication</option>
            </select>
          </label>

          {(
            [
              ["loginApiKey", "Login API"],
              [
                "currentUserApiKey",
                "Current user API"
              ],
              ["logoutApiKey", "Logout API"]
            ] as const
          ).map(([field, label]) => (
            <label key={field} className="property">
              {label}

              <select
                className="field"
                value={settings[field] ?? ""}
                onChange={(event) =>
                  updateAuth({
                    [field]:
                      event.target.value || null
                  })
                }
              >
                <option value="">Not set</option>

                {apis.map((api) => (
                  <option key={api.key} value={api.key}>
                    {api.method} {api.name}
                  </option>
                ))}
              </select>
            </label>
          ))}

          {routeSelect(
            "Login page",
            settings.loginPage,
            (loginPage) =>
              updateAuth({ loginPage: loginPage || "/login" })
          )}

          {routeSelect(
            "After login",
            settings.afterLogin,
            (afterLogin) =>
              updateAuth({ afterLogin: afterLogin || "/" })
          )}

          {routeSelect(
            "After logout",
            settings.afterLogout,
            (afterLogout) =>
              updateAuth({
                afterLogout: afterLogout || "/login"
              })
          )}

          {routeSelect(
            "Unauthorized page",
            settings.unauthorizedPage,
            (unauthorizedPage) =>
              updateAuth({
                unauthorizedPage:
                  unauthorizedPage || undefined
              })
          )}

          <p className="text-[11px] leading-4 text-slate-400">
            Passwords and tokens are never stored in the
            project. The backend must set secure cookies.
          </p>
        </div>
      </details>

      {editing && (
        <ApiEditor
          initial={editing}
          apis={apis}
          onCancel={() => setEditing(null)}
          onSave={(api) => {
            const exists = apis.some(
              (item) => item.key === api.key
            );

            onChangeApis(
              exists
                ? apis.map((item) =>
                    item.key === api.key ? api : item
                  )
                : [...apis, api]
            );

            setEditing(null);
          }}
        />
      )}
    </div>
  );
}
