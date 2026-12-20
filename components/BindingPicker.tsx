"use client";

import { useState, type ChangeEvent } from "react";

import { Database, X } from "lucide-react";

import type {
  ApiConfig,
  ComponentDefinition,
  PageDefinition,
  UiVariable
} from "@/lib/model";

import { routeParameters } from "@/lib/model";

export interface BindingSource {
  group: string;
  label: string;
  path: string;
}

export function buildBindingSources(options: {
  apis: ApiConfig[];
  variables: UiVariable[];
  pages: PageDefinition[];
  currentPage?: PageDefinition;
  components?: ComponentDefinition[];
}): BindingSource[] {
  const sources: BindingSource[] = [];
  const { apis, variables } = options;

  for (const api of apis) {
    sources.push({
      group: "API response",
      label: `${api.name} → data`,
      path: `${api.name}.data`
    });
    sources.push({
      group: "API response",
      label: `${api.name} → loading`,
      path: `${api.name}.loading`
    });
    sources.push({
      group: "API response",
      label: `${api.name} → error`,
      path: `${api.name}.error`
    });
    sources.push({
      group: "API response",
      label: `${api.name} → status`,
      path: `${api.name}.status`
    });
    sources.push({
      group: "API response",
      label: `${api.name} → success`,
      path: `${api.name}.success`
    });
  }

  for (const variable of variables) {
    sources.push({
      group: "Variable",
      label: variable.name,
      path: variable.name
    });
  }

  sources.push(
    {
      group: "Current user",
      label: "currentUser → name",
      path: "currentUser.name"
    },
    {
      group: "Current user",
      label: "currentUser → email",
      path: "currentUser.email"
    },
    {
      group: "Current user",
      label: "currentUser → avatar",
      path: "currentUser.avatar"
    },
    {
      group: "Current user",
      label: "currentUser → role",
      path: "currentUser.role"
    },
    {
      group: "Current user",
      label: "currentUser → id",
      path: "currentUser.id"
    },
    {
      group: "Authentication",
      label: "Is authenticated",
      path: "auth.authenticated"
    },
    {
      group: "Current list item",
      label: "item (current item)",
      path: "item"
    },
    {
      group: "Current list item",
      label: "item.id",
      path: "item.id"
    },
    {
      group: "Current list item",
      label: "item.title",
      path: "item.title"
    },
    {
      group: "Current list item",
      label: "item.name",
      path: "item.name"
    },
    {
      group: "Current list item",
      label: "item.thumbnail",
      path: "item.thumbnail"
    },
    {
      group: "Current list item",
      label: "item.image",
      path: "item.image"
    },
    {
      group: "Current list item",
      label: "item.videoUrl",
      path: "item.videoUrl"
    },
    {
      group: "Current list item",
      label: "item.description",
      path: "item.description"
    },
    {
      group: "Current list item",
      label: "item.channel",
      path: "item.channel"
    },
    {
      group: "Current list item",
      label: "item.views",
      path: "item.views"
    }
  );

  const params = new Set<string>();

  if (options.currentPage) {
    for (const name of routeParameters(
      options.currentPage.route
    )) {
      params.add(name);
    }

    for (const param of options.currentPage.parameters ?? []) {
      params.add(param.name);
    }
  }

  for (const name of params) {
    sources.push({
      group: "Route parameter",
      label: `route.${name}`,
      path: `route.${name}`
    });
  }

  sources.push(
    {
      group: "Query parameter",
      label: "query.v",
      path: "query.v"
    },
    {
      group: "Query parameter",
      label: "query.q",
      path: "query.q"
    },
    {
      group: "Template property",
      label: "props.name",
      path: "props.name"
    }
  );

  return sources;
}

export function BindingField({
  label,
  value,
  onChange,
  binding,
  onBindingChange,
  sources,
  multiline = false,
  placeholder,
  testId
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  binding?: string;
  onBindingChange: (path: string | undefined) => void;
  sources: BindingSource[];
  multiline?: boolean;
  placeholder?: string;
  testId?: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [manual, setManual] = useState(binding ?? "");

  const filtered = sources.filter((source) => {
    const text = `${source.group} ${source.label} ${source.path}`.toLowerCase();
    return text.includes(search.toLowerCase());
  });

  const groups: string[] = [];

  for (const source of filtered) {
    if (!groups.includes(source.group)) groups.push(source.group);
  }

  const inputProps = {
    className: "field",
    value,
    placeholder,
    "data-testid": testId,
    onChange: (
      event: ChangeEvent<HTMLInputElement>
    ) => onChange(event.target.value)
  };

  return (
    <div className="property">
      <span className="flex items-center justify-between gap-2">
        {label}

        <button
          type="button"
          title={`Use dynamic data for ${label}`}
          aria-label={`Bind ${label}`}
          className={[
            "flex h-5 w-5 items-center justify-center rounded",
            binding
              ? "bg-indigo-100 text-indigo-600"
              : "text-slate-400 hover:bg-slate-100"
          ].join(" ")}
          onClick={() => {
            setManual(binding ?? "");
            setSearch("");
            setOpen(true);
          }}
        >
          <Database size={13} />
        </button>
      </span>

      {binding ? (
        <div className="flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-1.5 text-xs text-indigo-700">
          <span className="flex-1 break-all font-mono">
            {binding}
          </span>

          <button
            type="button"
            aria-label={`Clear binding for ${label}`}
            className="text-indigo-400 hover:text-indigo-700"
            onClick={() => onBindingChange(undefined)}
          >
            <X size={13} />
          </button>
        </div>
      ) : multiline ? (
        <textarea
          rows={4}
          className="field"
          value={value}
          placeholder={placeholder}
          data-testid={testId}
          onChange={(event) =>
            onChange(event.target.value)
          }
        />
      ) : (
        <input {...inputProps} />
      )}

      {open && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-900/30 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setOpen(false);
            }
          }}
        >
          <div className="flex max-h-[80vh] w-full max-w-md flex-col rounded-xl border bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <h3 className="text-sm font-semibold">
                Select data source
              </h3>

              <button
                type="button"
                aria-label="Close data sources"
                onClick={() => setOpen(false)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-2 border-b p-3">
              <button
                type="button"
                className="btn-secondary w-full"
                onClick={() => {
                  onBindingChange(undefined);
                  setOpen(false);
                }}
              >
                Use static value
              </button>

              <div className="flex gap-2">
                <input
                  className="field text-xs"
                  placeholder="Data path, e.g. getProfile.data.name"
                  value={manual}
                  onChange={(event) =>
                    setManual(event.target.value)
                  }
                />

                <button
                  type="button"
                  className="btn-primary text-xs"
                  disabled={!manual.trim()}
                  onClick={() => {
                    const path = manual.trim();

                    if (
                      !/^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z0-9_]+)*$/.test(
                        path
                      )
                    ) {
                      return;
                    }

                    onBindingChange(path);
                    setOpen(false);
                  }}
                >
                  Apply
                </button>
              </div>

              <input
                className="field text-xs"
                placeholder="Search data sources..."
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
              />
            </div>

            <div className="flex-1 overflow-y-auto p-2">
              {filtered.length === 0 && (
                <p className="p-3 text-xs text-slate-400">
                  {sources.length === 0
                    ? "Add an API or variable in the Data panel."
                    : "No matching data sources."}
                </p>
              )}

              {groups.map((group) => (
                <div key={group} className="mb-2">
                  <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    {group}
                  </div>

                  {filtered
                    .filter(
                      (source) => source.group === group
                    )
                    .map((source) => (
                      <button
                        key={`${source.group}:${source.path}`}
                        type="button"
                        className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs hover:bg-indigo-50"
                        onClick={() => {
                          onBindingChange(source.path);
                          setOpen(false);
                        }}
                      >
                        <span>{source.label}</span>
                        <code className="text-[10px] text-slate-400">
                          {source.path}
                        </code>
                      </button>
                    ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function bindingsOf(
  component: ComponentDefinition
): Record<string, string> {
  return (
    (component as { bindings?: Record<string, string> })
      .bindings ?? {}
  );
}

export function withBinding(
  component: ComponentDefinition,
  property: string,
  path: string | undefined
): ComponentDefinition {
  const next = { ...bindingsOf(component) };

  if (path) next[property] = path;
  else delete next[property];

  const result = { ...component } as ComponentDefinition;

  if (Object.keys(next).length === 0) {
    delete (result as { bindings?: unknown }).bindings;
  } else {
    (result as { bindings?: Record<string, string> }).bindings =
      next;
  }

  return result;
}
