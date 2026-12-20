"use client";

import { useState } from "react";

import {
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Lock,
  LockOpen,
  Search
} from "lucide-react";

import type { ComponentDefinition } from "@/lib/model";

import { registry } from "@/lib/registry";

interface Props {
  components: ComponentDefinition[];
  selectedKeys: string[];
  onSelect: (keys: string[]) => void;
  onRename: (key: string, id: string) => void;
  onToggleVisible: (key: string) => void;
  onToggleLocked: (key: string) => void;
  onArrange: (
    key: string,
    where: "front" | "back" | "forward" | "backward"
  ) => void;
  onDuplicate: (key: string) => void;
  onDelete: (key: string) => void;
  onGroup: () => void;
  onUngroup: (key: string) => void;
}

function glyph(component: ComponentDefinition) {
  switch (component.type) {
    case "heading":
    case "text":
      return "T";
    case "image":
    case "video":
    case "logo":
      return "▧";
    case "avatar":
    case "icon":
      return "◉";
    case "button":
      return "▭";
    case "container":
    case "form":
      return "▾";
    case "checkbox":
      return "☑";
    case "divider":
      return "—";
    case "badge":
      return "◇";
    default:
      return "▫";
  }
}

export default function LayersPanel({
  components,
  selectedKeys,
  onSelect,
  onRename,
  onToggleVisible,
  onToggleLocked,
  onArrange,
  onDuplicate,
  onDelete,
  onGroup,
  onUngroup
}: Props) {
  const [search, setSearch] = useState("");
  const [collapsed, setCollapsed] = useState<
    Record<string, boolean>
  >({});
  const [renaming, setRenaming] = useState<string | null>(
    null
  );
  const [renameValue, setRenameValue] = useState("");

  const normalized = search.trim().toLowerCase();

  const childrenByParent = new Map<
    string | null,
    ComponentDefinition[]
  >();

  for (const component of components) {
    const list =
      childrenByParent.get(component.parent) ?? [];

    list.push(component);
    childrenByParent.set(component.parent, list);
  }

  const selected = selectedKeys
    .map((key) =>
      components.find((item) => item.key === key)
    )
    .filter(
      (item): item is ComponentDefinition =>
        item !== undefined
    );

  const primary = selected[0];

  function toggleCollapse(key: string) {
    setCollapsed((current) => ({
      ...current,
      [key]: !current[key]
    }));
  }

  function startRename(component: ComponentDefinition) {
    setRenaming(component.key);
    setRenameValue(component.id);
  }

  function commitRename(key: string) {
    const value = renameValue.trim();

    if (value) onRename(key, value);

    setRenaming(null);
  }

  function renderRow(
    component: ComponentDefinition,
    depth: number
  ) {
    const children =
      childrenByParent.get(component.key) ?? [];

    const isSelected = selectedKeys.includes(
      component.key
    );

    const isCollapsed = Boolean(collapsed[component.key]);

    return (
      <div key={component.key}>
        <div
          className={[
            "group flex items-center gap-1 rounded-md px-1.5 py-1 text-xs",
            isSelected
              ? "bg-indigo-50 text-indigo-700"
              : "text-slate-700 hover:bg-slate-100"
          ].join(" ")}
          style={{ paddingLeft: 6 + depth * 14 }}
          data-testid={`layer-${component.id}`}
          onClick={(event) => {
            if (
              event.shiftKey ||
              event.metaKey ||
              event.ctrlKey
            ) {
              onSelect(
                isSelected
                  ? selectedKeys.filter(
                      (key) => key !== component.key
                    )
                  : [...selectedKeys, component.key]
              );
            } else {
              onSelect([component.key]);
            }
          }}
        >
          {children.length > 0 ? (
            <button
              type="button"
              aria-label={
                isCollapsed
                  ? "Expand layer"
                  : "Collapse layer"
              }
              className="shrink-0 text-slate-400 hover:text-slate-700"
              onClick={(event) => {
                event.stopPropagation();
                toggleCollapse(component.key);
              }}
            >
              {isCollapsed ? (
                <ChevronRight size={12} />
              ) : (
                <ChevronDown size={12} />
              )}
            </button>
          ) : (
            <span className="w-3 shrink-0" />
          )}

          <span
            className="w-3.5 shrink-0 text-center text-[10px] text-slate-400"
            aria-hidden
          >
            {glyph(component)}
          </span>

          {renaming === component.key ? (
            <input
              autoFocus
              aria-label="Layer name"
              className="min-w-0 flex-1 rounded border border-indigo-300 bg-white px-1 py-0.5 text-xs"
              value={renameValue}
              onChange={(event) =>
                setRenameValue(event.target.value)
              }
              onClick={(event) => event.stopPropagation()}
              onBlur={() => commitRename(component.key)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  event.currentTarget.blur();
                }

                if (event.key === "Escape") {
                  setRenaming(null);
                }
              }}
            />
          ) : (
            <span
              className={[
                "min-w-0 flex-1 truncate",
                !component.visible ? "opacity-50" : ""
              ].join(" ")}
              title={`${registry[component.type].label} · ${component.id}`}
              onDoubleClick={(event) => {
                event.stopPropagation();
                startRename(component);
              }}
            >
              {component.id}
            </span>
          )}

          <button
            type="button"
            title={
              component.visible ? "Hide layer" : "Show layer"
            }
            aria-label={
              component.visible ? "Hide layer" : "Show layer"
            }
            className="shrink-0 text-slate-400 opacity-60 hover:text-indigo-600 group-hover:opacity-100"
            onClick={(event) => {
              event.stopPropagation();
              onToggleVisible(component.key);
            }}
          >
            {component.visible ? (
              <Eye size={13} />
            ) : (
              <EyeOff size={13} />
            )}
          </button>

          {component.layout && (
            <button
              type="button"
              title={
                component.layout.locked
                  ? "Unlock layer"
                  : "Lock layer"
              }
              aria-label={
                component.layout.locked
                  ? "Unlock layer"
                  : "Lock layer"
              }
              className={[
                "shrink-0 hover:text-indigo-600",
                component.layout.locked
                  ? "text-indigo-600 opacity-100"
                  : "text-slate-400 opacity-60 group-hover:opacity-100"
              ].join(" ")}
              onClick={(event) => {
                event.stopPropagation();
                onToggleLocked(component.key);
              }}
            >
              {component.layout.locked ? (
                <Lock size={12} />
              ) : (
                <LockOpen size={12} />
              )}
            </button>
          )}
        </div>

        {!isCollapsed &&
          children
            .slice()
            .reverse()
            .map((child) =>
              renderRow(child, depth + 1)
            )}
      </div>
    );
  }

  const roots = (childrenByParent.get(null) ?? [])
    .slice()
    .reverse();

  const matches = normalized
    ? components.filter(
        (component) =>
          component.id.toLowerCase().includes(normalized) ||
          registry[component.type].label
            .toLowerCase()
            .includes(normalized)
      )
    : [];

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search
          size={13}
          className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
        />

        <input
          aria-label="Search layers"
          className="field py-1.5 pl-7 text-xs"
          placeholder="Search layers..."
          value={search}
          onChange={(event) =>
            setSearch(event.target.value)
          }
        />
      </div>

      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1.5">
          {selected.length >= 2 && (
            <button
              type="button"
              title="Group selection (Ctrl+G)"
              className="btn-small"
              onClick={onGroup}
            >
              Group
            </button>
          )}

          {primary?.type === "container" && (
            <button
              type="button"
              title="Ungroup (Ctrl+Shift+G)"
              className="btn-small"
              onClick={() => onUngroup(primary.key)}
            >
              Ungroup
            </button>
          )}

          {primary && (
            <>
              <button
                type="button"
                title="Bring to front"
                className="btn-small"
                onClick={() =>
                  onArrange(primary.key, "front")
                }
              >
                Front
              </button>

              <button
                type="button"
                title="Bring forward"
                className="btn-small"
                onClick={() =>
                  onArrange(primary.key, "forward")
                }
              >
                Up
              </button>

              <button
                type="button"
                title="Send backward"
                className="btn-small"
                onClick={() =>
                  onArrange(primary.key, "backward")
                }
              >
                Down
              </button>

              <button
                type="button"
                title="Send to back"
                className="btn-small"
                onClick={() =>
                  onArrange(primary.key, "back")
                }
              >
                Back
              </button>

              <button
                type="button"
                title="Duplicate (Ctrl+D)"
                className="btn-small"
                onClick={() => onDuplicate(primary.key)}
              >
                Duplicate
              </button>

              <button
                type="button"
                title="Delete (Delete)"
                className="btn-danger"
                onClick={() => onDelete(primary.key)}
              >
                Delete
              </button>
            </>
          )}
        </div>
      )}

      <div className="max-h-64 space-y-0.5 overflow-y-auto pr-1">
        {components.length === 0 && (
          <p className="px-1 py-2 text-xs text-slate-400">
            No layers yet.
          </p>
        )}

        {normalized
          ? matches.map((component) =>
              renderRow(component, 0)
            )
          : roots.map((component) =>
              renderRow(component, 0)
            )}

        {normalized && matches.length === 0 && (
          <p className="px-1 py-2 text-xs text-slate-400">
            No matching layers.
          </p>
        )}
      </div>
    </div>
  );
}
