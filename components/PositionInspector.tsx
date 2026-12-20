"use client";

import {
  defaultLayoutFor,
  type ComponentDefinition,
  type ComponentLayout
} from "@/lib/model";

interface Props {
  component: ComponentDefinition;
  onChange: (component: ComponentDefinition) => void;
}

function NumberField({
  label,
  value,
  min,
  max,
  step = 1,
  suffix,
  onChange
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="property">
      <span>
        {label}
        {suffix ? (
          <span className="ml-1 text-slate-400">
            {suffix}
          </span>
        ) : null}
      </span>

      <input
        type="number"
        className="field"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={Math.round(value * 100) / 100}
        onChange={(event) => {
          const next = Number(event.target.value);

          if (Number.isNaN(next)) return;

          onChange(Math.min(max, Math.max(min, next)));
        }}
      />
    </label>
  );
}

export default function PositionInspector({
  component,
  onChange
}: Props) {
  const layout = component.layout;

  function update(changes: Partial<ComponentLayout>) {
    if (!layout) return;

    onChange({
      ...component,
      layout: {
        ...layout,
        ...changes
      }
    } as ComponentDefinition);
  }

  function enableFreeLayout() {
    const base = defaultLayoutFor(component.type, 24, 24);

    const next = {
      ...component,
      layout: base
    } as ComponentDefinition;

    if ("position" in next) {
      delete (next as { position?: unknown }).position;
    }

    onChange(next);
  }

  function returnToFlow() {
    const next = { ...component } as ComponentDefinition;

    if ("layout" in next) {
      delete (next as { layout?: unknown }).layout;
    }

    if ("position" in next) {
      delete (next as { position?: unknown }).position;
    }

    onChange(next);
  }

  return (
    <section className="space-y-4 rounded-xl border bg-white p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">
          Position & Size
        </h3>

        {layout && (
          <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-medium text-indigo-600">
            Free layout
          </span>
        )}
      </div>

      {!layout ? (
        <>
          <p className="text-xs leading-5 text-slate-500">
            This element is in the normal flow layout. Drag it
            on the canvas to place it freely, or enable free
            layout here.
          </p>

          <button
            type="button"
            className="btn-secondary w-full"
            onClick={enableFreeLayout}
          >
            Enable free layout
          </button>
        </>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <NumberField
              label="X"
              suffix="px"
              value={layout.x}
              min={-10000}
              max={10000}
              onChange={(x) => update({ x })}
            />

            <NumberField
              label="Y"
              suffix="px"
              value={layout.y}
              min={-10000}
              max={10000}
              onChange={(y) => update({ y })}
            />

            <NumberField
              label="W"
              suffix="px"
              value={layout.width}
              min={1}
              max={10000}
              onChange={(width) => update({ width })}
            />

            <NumberField
              label="H"
              suffix="px"
              value={layout.height}
              min={1}
              max={10000}
              onChange={(height) => update({ height })}
            />
          </div>

          <NumberField
            label="Rotation"
            suffix="°"
            value={layout.rotation ?? 0}
            min={-360}
            max={360}
            onChange={(rotation) => update({ rotation })}
          />

          <label className="check">
            <input
              type="checkbox"
              checked={Boolean(layout.locked)}
              onChange={(event) =>
                update({ locked: event.target.checked })
              }
            />
            Lock position on canvas
          </label>

          <button
            type="button"
            className="btn-secondary w-full"
            onClick={returnToFlow}
          >
            Return to flow layout
          </button>
        </>
      )}

      <div className="rounded-lg bg-indigo-50 p-3 text-[11px] leading-5 text-indigo-700">
        Drag to move · corner or edge handles to resize
        <br />
        Shift + resize keeps proportions
        <br />
        Alt + drag duplicates · Alt disables snapping
        <br />
        Arrows move 1px · Shift + arrows move 10px
        <br />
        Double-click text to edit it in place
      </div>
    </section>
  );
}
