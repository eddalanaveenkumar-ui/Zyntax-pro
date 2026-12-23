"use client";

import {
  fontFamilies,
  type Design
} from "@/lib/design";

interface Props {
  design?: Design;

  onChange: (design: Design) => void;
}

const presets = [
  "#FFFFFF",
  "#000000",
  "#0F172A",
  "#475569",
  "#EF4444",
  "#F97316",
  "#EAB308",
  "#22C55E",
  "#14B8A6",
  "#06B6D4",
  "#3B82F6",
  "#6366F1",
  "#8B5CF6",
  "#D946EF",
  "#EC4899"
];

export function ColorField({
  label,
  value,
  fallback,
  onChange
}: {
  label: string;
  value?: string;
  fallback: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <label className="property">
        {label}

        <div className="flex items-center gap-2">
          <input
            type="color"
            className="h-10 w-12 cursor-pointer rounded-lg border bg-white p-1"
            value={value ?? fallback}
            onChange={(event) =>
              onChange(event.target.value)
            }
          />

          <input
            className="field font-mono"
            value={value ?? fallback}
            maxLength={7}
            onChange={(event) =>
              onChange(event.target.value)
            }
          />
        </div>
      </label>

      <div className="flex flex-wrap gap-1.5">
        {presets.map((color) => (
          <button
            type="button"
            key={color}
            title={color}
            aria-label={`${label} ${color}`}
            className="h-5 w-5 rounded-full border border-slate-200 transition-transform hover:scale-125"
            style={{ backgroundColor: color }}
            onClick={() => onChange(color)}
          />
        ))}
      </div>
    </div>
  );
}

export default function DesignInspector({
  design = {},
  onChange
}: Props) {
  function update(changes: Partial<Design>) {
    onChange({
      ...design,
      ...changes
    });
  }

  function slider(
    label: string,
    field: keyof Design,
    fallback: number,
    min: number,
    max: number,
    step = 1,
    suffix = ""
  ) {
    const value =
      typeof design[field] === "number"
        ? Number(design[field])
        : fallback;

    return (
      <label className="property">
        <span className="flex justify-between">
          <span>{label}</span>

          <span className="text-indigo-600">
            {value}
            {suffix}
          </span>
        </span>

        <input
          type="range"
          className="w-full accent-indigo-600"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(event) =>
            update({
              [field]: Number(event.target.value)
            } as Partial<Design>)
          }
        />
      </label>
    );
  }

  return (
    <details className="rounded-xl border bg-white" open>
      <summary className="cursor-pointer p-4 text-sm font-semibold">
        Design & Appearance
      </summary>

      <div className="space-y-5 border-t p-4">
        <ColorField
          label="Background color"
          value={design.backgroundColor}
          fallback="#FFFFFF"
          onChange={(backgroundColor) =>
            update({ backgroundColor })
          }
        />

        <ColorField
          label="Text / icon color"
          value={design.textColor}
          fallback="#0F172A"
          onChange={(textColor) => update({ textColor })}
        />

        <label className="check">
          <input
            type="checkbox"
            checked={design.gradientEnabled ?? false}
            onChange={(event) =>
              update({
                gradientEnabled: event.target.checked
              })
            }
          />
          Gradient background
        </label>

        {design.gradientEnabled && (
          <>
            <ColorField
              label="Second gradient color"
              value={design.gradientColor}
              fallback="#9333EA"
              onChange={(gradientColor) =>
                update({ gradientColor })
              }
            />

            {slider(
              "Gradient angle",
              "gradientAngle",
              135,
              0,
              360,
              1,
              "°"
            )}

            <div
              className="h-14 rounded-lg"
              style={{
                background: `linear-gradient(
                  ${design.gradientAngle ?? 135}deg,
                  ${design.backgroundColor ?? "#6366F1"},
                  ${design.gradientColor ?? "#9333EA"}
                )`
              }}
            />
          </>
        )}

        <hr />

        <h4 className="section-title">Typography</h4>

        <label className="property">
          Font family

          <select
            className="field"
            value={design.fontFamily ?? ""}
            onChange={(event) =>
              update({
                fontFamily: (event.target.value ||
                  undefined) as Design["fontFamily"]
              })
            }
          >
            <option value="">Default</option>

            {fontFamilies.map((font) => (
              <option
                key={font}
                value={font}
                style={{ fontFamily: font }}
              >
                {font}
              </option>
            ))}
          </select>
        </label>

        {slider(
          "Font size",
          "fontSize",
          16,
          8,
          100,
          1,
          "px"
        )}

        {slider(
          "Font weight",
          "fontWeight",
          400,
          100,
          900,
          100
        )}

        {slider(
          "Letter spacing",
          "letterSpacing",
          0,
          -3,
          15,
          0.5,
          "px"
        )}

        <label className="property">
          Text alignment

          <select
            className="field"
            value={design.textAlign ?? "left"}
            onChange={(event) =>
              update({
                textAlign:
                  event.target.value as Design["textAlign"]
              })
            }
          >
            <option value="left">Left</option>
            <option value="center">Center</option>
            <option value="right">Right</option>
            <option value="justify">Justify</option>
          </select>
        </label>

        <hr />

        <h4 className="section-title">Border & Corners</h4>

        <ColorField
          label="Border color"
          value={design.borderColor}
          fallback="#CBD5E1"
          onChange={(borderColor) =>
            update({ borderColor })
          }
        />

        <label className="property">
          Border style

          <select
            className="field"
            value={design.borderStyle ?? "solid"}
            onChange={(event) =>
              update({
                borderStyle:
                  event.target.value as Design["borderStyle"]
              })
            }
          >
            <option value="solid">Solid</option>
            <option value="dashed">Dashed</option>
            <option value="dotted">Dotted</option>
            <option value="double">Double</option>
            <option value="none">None</option>
          </select>
        </label>

        {slider(
          "Border width",
          "borderWidth",
          0,
          0,
          20,
          1,
          "px"
        )}

        {slider(
          "Border radius",
          "borderRadius",
          0,
          0,
          100,
          1,
          "px"
        )}

        <hr />

        <h4 className="section-title">
          Dimensions & Effects
        </h4>

        {slider("Width", "width", 100, 5, 100, 1, "%")}

        {slider(
          "Minimum height",
          "minHeight",
          0,
          0,
          1000,
          5,
          "px"
        )}

        {slider("Opacity", "opacity", 100, 0, 100, 1, "%")}

        <label className="property">
          Shadow

          <select
            className="field"
            value={design.shadow ?? "none"}
            onChange={(event) =>
              update({
                shadow:
                  event.target.value as Design["shadow"]
              })
            }
          >
            <option value="none">None</option>
            <option value="small">Small</option>
            <option value="medium">Medium</option>
            <option value="large">Large</option>
            <option value="extraLarge">Extra large</option>
            <option value="inner">Inner</option>
          </select>
        </label>

        <hr />

        <h4 className="section-title">Hover effects</h4>

        <ColorField
          label="Hover background"
          value={design.hoverBackground}
          fallback="#4338CA"
          onChange={(hoverBackground) =>
            update({ hoverBackground })
          }
        />

        <ColorField
          label="Hover text color"
          value={design.hoverColor}
          fallback="#FFFFFF"
          onChange={(hoverColor) =>
            update({ hoverColor })
          }
        />

        {slider(
          "Hover scale",
          "hoverScale",
          1,
          0.5,
          1.5,
          0.01,
          "×"
        )}

        {slider(
          "Transition",
          "transitionDuration",
          200,
          0,
          2000,
          50,
          "ms"
        )}

        <button
          type="button"
          className="btn-secondary w-full"
          onClick={() => onChange({})}
        >
          Reset styling
        </button>
      </div>
    </details>
  );
}
