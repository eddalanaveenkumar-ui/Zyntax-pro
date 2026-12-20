"use client";

import { useState } from "react";

import { iconNames, iconLibrary } from "@/lib/icons";

import type { ComponentDefinition } from "@/lib/model";

interface Props {
  component: ComponentDefinition;

  onChange: (component: ComponentDefinition) => void;
}

export default function ExtraInspector({
  component: c,
  onChange
}: Props) {
  const [search, setSearch] = useState("");

  if (c.type !== "icon" && c.type !== "progress" && c.type !== "spacer" && c.type !== "divider") {
    return null;
  }

  return (
    <div className="space-y-4">
      {c.type === "icon" && (
        <>
          <label className="property">
            Search icons

            <input
              className="field"
              placeholder="Search user, home, mail..."
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
            />
          </label>

          <div className="grid max-h-64 grid-cols-5 gap-2 overflow-y-auto rounded-lg border p-2">
            {iconNames
              .filter((name) =>
                name
                  .toLowerCase()
                  .includes(search.toLowerCase())
              )
              .map((name) => {
                const Icon = iconLibrary[name];

                return (
                  <button
                    type="button"
                    key={name}
                    title={name}
                    aria-label={name}
                    className={[
                      "flex aspect-square items-center justify-center rounded-lg border",
                      c.icon === name
                        ? "border-indigo-500 bg-indigo-50 text-indigo-600"
                        : "border-slate-200 hover:bg-slate-100"
                    ].join(" ")}
                    onClick={() =>
                      onChange({
                        ...c,
                        icon: name
                      })
                    }
                  >
                    <Icon size={21} />
                  </button>
                );
              })}
          </div>

          <p className="text-xs text-indigo-600">
            Selected: {c.icon}
          </p>

          <label className="property">
            Icon size: {c.size}px

            <input
              type="range"
              min={8}
              max={300}
              value={c.size}
              onChange={(event) =>
                onChange({
                  ...c,
                  size: Number(event.target.value)
                })
              }
            />
          </label>

          <label className="property">
            Stroke width: {c.strokeWidth}

            <input
              type="range"
              min={0.5}
              max={5}
              step={0.5}
              value={c.strokeWidth}
              onChange={(event) =>
                onChange({
                  ...c,
                  strokeWidth: Number(event.target.value)
                })
              }
            />
          </label>
        </>
      )}

      {c.type === "progress" && (
        <>
          <label className="property">
            Progress: {c.value}%

            <input
              type="range"
              min={0}
              max={100}
              value={c.value}
              onChange={(event) =>
                onChange({
                  ...c,
                  value: Number(event.target.value)
                })
              }
            />
          </label>

          <label className="property">
            Height (px)

            <input
              type="number"
              className="field"
              value={c.height}
              onChange={(event) =>
                onChange({
                  ...c,
                  height: Number(event.target.value)
                })
              }
            />
          </label>
        </>
      )}

      {c.type === "spacer" && (
        <label className="property">
          Height (px)

          <input
            type="number"
            className="field"
            value={c.height}
            onChange={(event) =>
              onChange({
                ...c,
                height: Number(event.target.value)
              })
            }
          />
        </label>
      )}

      {c.type === "divider" && (
        <label className="property">
          Thickness (px)

          <input
            type="number"
            className="field"
            value={c.thickness}
            onChange={(event) =>
              onChange({
                ...c,
                thickness: Number(event.target.value)
              })
            }
          />
        </label>
      )}
    </div>
  );
}
