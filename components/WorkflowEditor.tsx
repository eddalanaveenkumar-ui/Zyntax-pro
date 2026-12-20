"use client";

import { useState } from "react";

import {
  ReactFlow,
  Background,
  Controls,
  Position,
  type Node,
  type Edge
} from "@xyflow/react";

import type {
  Action,
  ApiConfig,
  Workflow,
  PageDefinition
} from "@/lib/model";

import { routeParameters } from "@/lib/model";

interface Props {
  event: "onClick" | "onSubmit";
  workflow: Workflow;
  pages: PageDefinition[];
  apis?: ApiConfig[];
  onChange: (workflow: Workflow) => void;
}

function summary(action: Action, apis: ApiConfig[]): string {
  const apiName = (key: string) =>
    apis.find((api) => api.key === key)?.name ?? "Missing API";

  switch (action.type) {
    case "navigate":
      return `Navigate → ${action.route}`;

    case "notify":
      return `Notify: ${action.message}`;

    case "setVariable":
      return `Set ${action.name}`;

    case "navigateBack":
      return "Navigate back";

    case "openUrl":
      return `Open URL ${action.url}`;

    case "callApi":
      return `Call API ${apiName(action.apiId)}`;

    case "refreshApi":
      return `Refresh API ${apiName(action.apiId)}`;

    case "toggleVariable":
      return `Toggle ${action.name}`;

    case "incrementVariable":
      return `Increment ${action.name}`;

    case "decrementVariable":
      return `Decrement ${action.name}`;

    case "scrollTo":
      return `Scroll to ${action.target}`;

    case "loadCurrentUser":
      return "Load current user";

    case "logout":
      return "Logout";
  }
}

function ApiSelect({
  value,
  apis,
  onChange
}: {
  value: string;
  apis: ApiConfig[];
  onChange: (value: string) => void;
}) {
  return (
    <select
      className="field"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">Choose an API</option>

      {apis.map((api) => (
        <option key={api.key} value={api.key}>
          {api.method} {api.name}
        </option>
      ))}
    </select>
  );
}

export default function WorkflowEditor({
  event,
  workflow,
  pages,
  apis = [],
  onChange
}: Props) {
  const [selectedKey, setSelectedKey] = useState<string | null>(
    workflow[0]?.key ?? null
  );
  const [mode, setMode] = useState<"simple" | "advanced">(
    "simple"
  );

  const selected = workflow.find(
    (action) => action.key === selectedKey
  );

  const index = workflow.findIndex(
    (action) => action.key === selectedKey
  );

  const nodes: Node[] = [
    {
      id: "event",
      type: "input",
      position: { x: 18, y: 10 },
      data: { label: event },
      sourcePosition: Position.Bottom,
      style: {
        width: 180,
        background: "#eef2ff",
        borderColor: "#6366f1",
        fontWeight: 600
      }
    },

    ...workflow.map((action, actionIndex): Node => ({
      id: action.key,
      position: {
        x: 18,
        y: 85 + actionIndex * 85
      },
      data: {
        label: `${actionIndex + 1}. ${summary(action, apis)}`
      },
      sourcePosition: Position.Bottom,
      targetPosition: Position.Top,
      style: {
        width: 180,
        borderColor:
          selectedKey === action.key ? "#4f46e5" : "#cbd5e1",
        background:
          selectedKey === action.key ? "#eef2ff" : "#ffffff"
      }
    }))
  ];

  const edges: Edge[] = workflow.map((action, actionIndex) => ({
    id: `edge-${action.key}`,
    source:
      actionIndex === 0
        ? "event"
        : workflow[actionIndex - 1].key,
    target: action.key,
    type: "smoothstep"
  }));

  function add(type: Action["type"]) {
    const key = crypto.randomUUID();

    let action: Action;

    switch (type) {
      case "navigate":
        action = {
          key,
          type,
          route: pages[0].route
        };
        break;

      case "notify":
        action = {
          key,
          type,
          message: "Action completed."
        };
        break;

      case "setVariable":
        action = {
          key,
          type,
          name: "message",
          value: "Hello"
        };
        break;

      case "navigateBack":
        action = { key, type };
        break;

      case "openUrl":
        action = {
          key,
          type,
          url: "https://example.com",
          newTab: true
        };
        break;

      case "callApi":
        action = {
          key,
          type,
          apiId: apis[0]?.key ?? crypto.randomUUID(),
          bodyFromForm: event === "onSubmit",
          continueOnError: false
        };
        break;

      case "refreshApi":
        action = {
          key,
          type,
          apiId: apis[0]?.key ?? crypto.randomUUID()
        };
        break;

      case "toggleVariable":
        action = { key, type, name: "flag" };
        break;

      case "incrementVariable":
      case "decrementVariable":
        action = { key, type, name: "count", by: 1 };
        break;

      case "scrollTo":
        action = { key, type, target: "#section" };
        break;

      case "loadCurrentUser":
        action = { key, type };
        break;

      case "logout":
        action = { key, type };
        break;
    }

    onChange([...workflow, action]);
    setSelectedKey(key);
  }

  function update(action: Action) {
    onChange(
      workflow.map((item) =>
        item.key === action.key ? action : item
      )
    );
  }

  function move(offset: -1 | 1) {
    const destination = index + offset;

    if (
      index < 0 ||
      destination < 0 ||
      destination >= workflow.length
    ) {
      return;
    }

    const next = [...workflow];

    [next[index], next[destination]] = [
      next[destination],
      next[index]
    ];

    onChange(next);
  }

  function remove() {
    const next = workflow.filter(
      (item) => item.key !== selectedKey
    );

    onChange(next);
    setSelectedKey(next[0]?.key ?? null);
  }

  const extraAdds: Array<[Action["type"], string]> = [
    ["callApi", "+ Call API"],
    ["refreshApi", "+ Refresh API"],
    ["openUrl", "+ Open URL"],
    ["navigateBack", "+ Back"],
    ["toggleVariable", "+ Toggle"],
    ["incrementVariable", "+ Increment"],
    ["decrementVariable", "+ Decrement"],
    ["scrollTo", "+ Scroll to"],
    ["logout", "+ Logout"],
    ["loadCurrentUser", "+ Load user"]
  ];

  return (
    <section className="space-y-3 border-t pt-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold">Actions</h3>
          <p className="text-xs text-slate-500">{event}</p>
        </div>

        <div className="flex rounded-lg bg-slate-100 p-0.5 text-[11px]">
          {(["simple", "advanced"] as const).map((item) => (
            <button
              key={item}
              type="button"
              className={[
                "rounded-md px-2 py-1 capitalize",
                mode === item
                  ? "bg-white font-medium text-indigo-600 shadow-sm"
                  : "text-slate-500"
              ].join(" ")}
              onClick={() => setMode(item)}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      {mode === "advanced" && (
        <div className="h-56 overflow-hidden rounded-lg border bg-white">
          <ReactFlow
            key={`${event}-${workflow.length}`}
            nodes={nodes}
            edges={edges}
            fitView
            minZoom={0.1}
            maxZoom={1.5}
            nodesDraggable={false}
            nodesConnectable={false}
            deleteKeyCode={null}
            elementsSelectable
            onNodeClick={(_, node) => {
              if (node.id !== "event") {
                setSelectedKey(node.id);
              }
            }}
          >
            <Background />
            <Controls showInteractive={false} />
          </ReactFlow>
        </div>
      )}

      {mode === "simple" && workflow.length > 0 && (
        <ol className="space-y-1">
          {workflow.map((action, actionIndex) => (
            <li key={action.key}>
              <button
                type="button"
                className={[
                  "flex w-full items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs",
                  selectedKey === action.key
                    ? "border-indigo-400 bg-indigo-50 text-indigo-700"
                    : "border-slate-200 bg-white hover:bg-slate-50"
                ].join(" ")}
                onClick={() => setSelectedKey(action.key)}
              >
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-slate-200 text-[10px] font-semibold">
                  {actionIndex + 1}
                </span>
                <span className="truncate">
                  {summary(action, apis)}
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}

      {workflow.length === 0 && (
        <p className="text-sm text-slate-500">
          No actions configured.
        </p>
      )}

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          className="btn-small"
          disabled={workflow.length >= 30}
          onClick={() => add("navigate")}
        >
          + Navigate
        </button>

        <button
          type="button"
          className="btn-small"
          disabled={workflow.length >= 30}
          onClick={() => add("notify")}
        >
          + Notify
        </button>

        <button
          type="button"
          className="btn-small"
          disabled={workflow.length >= 30}
          onClick={() => add("setVariable")}
        >
          + Variable
        </button>

        {extraAdds.map(([type, label]) => (
          <button
            key={type}
            type="button"
            className="btn-small"
            disabled={workflow.length >= 30}
            onClick={() => add(type)}
          >
            {label}
          </button>
        ))}
      </div>

      {selected && (
        <div className="space-y-3 rounded-lg border bg-slate-50 p-3">
          <div className="text-sm font-semibold">
            Action {index + 1}: {summary(selected, apis)}
          </div>

          {selected.type === "navigate" && (
            <>
              <label className="property">
                Target page

                <select
                  className="field"
                  value={selected.route}
                  onChange={(event) =>
                    update({
                      ...selected,
                      route: event.target.value,
                      params: undefined
                    })
                  }
                >
                  {!pages.some(
                    (page) =>
                      page.route === selected.route
                  ) && (
                    <option value={selected.route}>
                      Missing: {selected.route}
                    </option>
                  )}

                  {pages.map((page) => (
                    <option key={page.key} value={page.route}>
                      {page.name} ({page.route})
                    </option>
                  ))}
                </select>
              </label>

              {routeParameters(selected.route).map((param) => (
                <label key={param} className="property">
                  Parameter {param}

                  <input
                    className="field"
                    placeholder="Value or {{item.id}}"
                    value={selected.params?.[param] ?? ""}
                    onChange={(event) =>
                      update({
                        ...selected,
                        params: {
                          ...(selected.params ?? {}),
                          [param]: event.target.value
                        }
                      })
                    }
                  />
                </label>
              ))}
            </>
          )}

          {selected.type === "notify" && (
            <label className="property">
              Message

              <textarea
                className="field"
                value={selected.message}
                maxLength={500}
                onChange={(event) =>
                  update({
                    ...selected,
                    message: event.target.value
                  })
                }
              />
            </label>
          )}

          {selected.type === "setVariable" && (
            <>
              <label className="property">
                Variable name

                <input
                  className="field"
                  value={selected.name}
                  onChange={(event) =>
                    update({
                      ...selected,
                      name: event.target.value
                    })
                  }
                />
              </label>

              <label className="property">
                Static value

                <input
                  className="field"
                  value={selected.value}
                  maxLength={1000}
                  onChange={(event) =>
                    update({
                      ...selected,
                      value: event.target.value
                    })
                  }
                />
              </label>
            </>
          )}

          {selected.type === "openUrl" && (
            <>
              <label className="property">
                URL

                <input
                  className="field"
                  value={selected.url}
                  onChange={(event) =>
                    update({
                      ...selected,
                      url: event.target.value
                    })
                  }
                />
              </label>

              <label className="check">
                <input
                  type="checkbox"
                  checked={Boolean(selected.newTab)}
                  onChange={(event) =>
                    update({
                      ...selected,
                      newTab: event.target.checked
                    })
                  }
                />
                Open in new tab
              </label>
            </>
          )}

          {selected.type === "callApi" && (
            <>
              <label className="property">
                API

                <ApiSelect
                  value={selected.apiId}
                  apis={apis}
                  onChange={(apiId) =>
                    update({ ...selected, apiId })
                  }
                />
              </label>

              <label className="check">
                <input
                  type="checkbox"
                  checked={Boolean(selected.bodyFromForm)}
                  onChange={(event) =>
                    update({
                      ...selected,
                      bodyFromForm: event.target.checked
                    })
                  }
                />
                Send current form values
              </label>

              <label className="check">
                <input
                  type="checkbox"
                  checked={Boolean(
                    selected.continueOnError
                  )}
                  onChange={(event) =>
                    update({
                      ...selected,
                      continueOnError: event.target.checked
                    })
                  }
                />
                Continue when the request fails
              </label>

              {apis.length === 0 && (
                <p className="text-xs text-amber-600">
                  Add an API in the Data panel first.
                </p>
              )}
            </>
          )}

          {selected.type === "refreshApi" && (
            <label className="property">
              API

              <ApiSelect
                value={selected.apiId}
                apis={apis}
                onChange={(apiId) =>
                  update({ ...selected, apiId })
                }
              />
            </label>
          )}

          {(selected.type === "toggleVariable" ||
            selected.type === "incrementVariable" ||
            selected.type === "decrementVariable") && (
            <>
              <label className="property">
                Variable name

                <input
                  className="field"
                  value={selected.name}
                  onChange={(event) =>
                    update({
                      ...selected,
                      name: event.target.value
                    })
                  }
                />
              </label>

              {selected.type !== "toggleVariable" && (
                <label className="property">
                  Amount

                  <input
                    type="number"
                    className="field"
                    value={selected.by ?? 1}
                    onChange={(event) =>
                      update({
                        ...selected,
                        by: Number(event.target.value) || 1
                      })
                    }
                  />
                </label>
              )}
            </>
          )}

          {selected.type === "scrollTo" && (
            <label className="property">
              CSS selector

              <input
                className="field"
                value={selected.target}
                onChange={(event) =>
                  update({
                    ...selected,
                    target: event.target.value
                  })
                }
              />
            </label>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              className="btn-small"
              disabled={index === 0}
              onClick={() => move(-1)}
            >
              ↑
            </button>

            <button
              type="button"
              className="btn-small"
              disabled={index === workflow.length - 1}
              onClick={() => move(1)}
            >
              ↓
            </button>

            <button
              type="button"
              className="btn-danger"
              onClick={remove}
            >
              Remove action
            </button>
          </div>
        </div>
      )}

      <p className="text-xs text-slate-500">
        Actions run from top to bottom. Navigation ends the
        workflow.
      </p>
    </section>
  );
}
