"use client";

import type { ComponentDefinition } from "@/lib/model";

import JsonBodyBuilder from "./JsonBodyBuilder";

type FormComponent = Extract<
  ComponentDefinition,
  { type: "form" }
>;

export default function FormInspector({
  component,
  components,
  onChange
}: {
  component: FormComponent;
  components: ComponentDefinition[];
  onChange: (component: FormComponent) => void;
}) {
  const layout = component.formLayout ?? "free";

  return (
    <div className="space-y-4">
      <section className="space-y-3 rounded-xl border bg-white p-4">
        <h3 className="text-sm font-semibold">Form settings</h3>

        <label className="property">
          Form name

          <input
            className="field"
            placeholder="e.g. loginForm"
            value={component.name ?? ""}
            onChange={(event) =>
              onChange({
                ...component,
                name: event.target.value || undefined
              })
            }
          />
        </label>

        <label className="property">
          Layout

          <select
            className="field"
            value={layout}
            onChange={(event) =>
              onChange({
                ...component,
                formLayout: event.target
                  .value as FormComponent["formLayout"]
              })
            }
          >
            <option value="vertical">Vertical</option>
            <option value="horizontal">Horizontal</option>
            <option value="grid">Grid</option>
            <option value="free">
              Free positioning
            </option>
          </select>
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="property">
            Gap

            <input
              type="number"
              min={0}
              max={128}
              className="field"
              value={component.gap}
              onChange={(event) =>
                onChange({
                  ...component,
                  gap: Math.min(
                    128,
                    Math.max(0, Number(event.target.value) || 0)
                  )
                })
              }
            />
          </label>

          <label className="property">
            Padding

            <input
              type="number"
              min={0}
              max={128}
              className="field"
              value={component.padding}
              onChange={(event) =>
                onChange({
                  ...component,
                  padding: Math.min(
                    128,
                    Math.max(0, Number(event.target.value) || 0)
                  )
                })
              }
            />
          </label>
        </div>

        <label className="property">
          Alignment

          <select
            className="field"
            value={component.align ?? "stretch"}
            onChange={(event) =>
              onChange({
                ...component,
                align: event.target
                  .value as FormComponent["align"]
              })
            }
          >
            <option value="stretch">Stretch</option>
            <option value="start">Start</option>
            <option value="center">Center</option>
            <option value="end">End</option>
          </select>
        </label>

        <label className="check">
          <input
            type="checkbox"
            checked={component.autoHeight ?? true}
            onChange={(event) =>
              onChange({
                ...component,
                autoHeight: event.target.checked
              })
            }
          />
          Auto height
        </label>

        <label className="check">
          <input
            type="checkbox"
            checked={component.submitOnEnter ?? true}
            onChange={(event) =>
              onChange({
                ...component,
                submitOnEnter: event.target.checked
              })
            }
          />
          Submit on Enter
        </label>

        <label className="property">
          Validate on

          <select
            className="field"
            value={component.validateOn ?? "submit"}
            onChange={(event) =>
              onChange({
                ...component,
                validateOn: event.target
                  .value as FormComponent["validateOn"]
              })
            }
          >
            <option value="submit">Submit</option>
            <option value="blur">Blur</option>
            <option value="change">Change</option>
          </select>
        </label>

        <label className="check">
          <input
            type="checkbox"
            checked={
              component.showValidationErrors ?? true
            }
            onChange={(event) =>
              onChange({
                ...component,
                showValidationErrors: event.target.checked
              })
            }
          />
          Show validation errors
        </label>

        <label className="property">
          Submit button label

          <input
            className="field"
            value={component.submitLabel}
            onChange={(event) =>
              onChange({
                ...component,
                submitLabel: event.target.value
              })
            }
          />
        </label>

        <label className="property">
          Default layout for fields

          <span className="block text-xs text-slate-500">
            {layout === "free"
              ? "Fields are placed freely on the canvas."
              : "Fields are arranged automatically in order."}
          </span>
        </label>
      </section>

      <JsonBodyBuilder
        key={component.key}
        component={component}
        components={components}
        onChange={onChange}
      />
    </div>
  );
}
