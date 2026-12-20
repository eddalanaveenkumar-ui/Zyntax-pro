"use client";

import { useState, type ReactNode } from "react";

import type {
  ComponentDefinition,
  FieldValidation,
  InputType
} from "@/lib/model";

import { inputTypes } from "@/lib/model";

import {
  fieldNameOf,
  inputKind,
  isFieldComponent,
  validationOf,
  type FieldComponent
} from "@/lib/forms";

function Row({
  label,
  children
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="property">
      {label}
      {children}
    </label>
  );
}

function NumberInput({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  placeholder
}: {
  label: string;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
}) {
  return (
    <Row label={label}>
      <input
        type="number"
        className="field"
        min={min}
        max={max}
        step={step}
        placeholder={placeholder}
        value={value === undefined ? "" : value}
        onChange={(event) => {
          const raw = event.target.value;

          if (raw === "") {
            onChange(undefined);
            return;
          }

          const parsed = Number(raw);

          if (!Number.isNaN(parsed)) onChange(parsed);
        }}
      />
    </Row>
  );
}

function CheckRow({
  label,
  checked,
  onChange
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="check">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      {label}
    </label>
  );
}

function ValidationSection({
  component,
  validation,
  onChange
}: {
  component: FieldComponent;
  validation: FieldValidation;
  onChange: (next: FieldValidation) => void;
}) {
  const [openAppearance, setOpenAppearance] = useState(false);
  const kind = inputKind(component);

  function set<K extends keyof FieldValidation>(
    key: K,
    value: FieldValidation[K]
  ) {
    const next = { ...validation };

    if (value === undefined) delete next[key];
    else next[key] = value;

    onChange(next);
  }

  const isTextual =
    component.type === "textarea" ||
    (component.type === "input" &&
      ["text", "email", "password", "tel", "search", "url"].includes(
        kind
      ));

  const isPassword = kind === "password";

  return (
    <section className="space-y-3 rounded-xl border bg-white p-4">
      <h3 className="text-sm font-semibold">Validation</h3>

      {(kind === "email" || kind === "url") && (
        <CheckRow
          label={
            kind === "email"
              ? "Email format"
              : "Valid URL"
          }
          checked={
            kind === "email"
              ? validation.emailFormat !== false
              : validation.urlFormat !== false
          }
          onChange={(checked) =>
            set(
              kind === "email"
                ? "emailFormat"
                : "urlFormat",
              checked
            )
          }
        />
      )}

      {kind === "url" && (
        <CheckRow
          label="HTTPS only"
          checked={Boolean(validation.httpsOnly)}
          onChange={(checked) =>
            set("httpsOnly", checked || undefined)
          }
        />
      )}

      {kind === "tel" && (
        <>
          <CheckRow
            label="Phone number format"
            checked={validation.phoneFormat !== false}
            onChange={(checked) =>
              set("phoneFormat", checked)
            }
          />
          <Row label="Country code">
            <input
              className="field"
              placeholder="e.g. +91"
              value={validation.countryCode ?? ""}
              onChange={(event) =>
                set(
                  "countryCode",
                  event.target.value || undefined
                )
              }
            />
          </Row>
        </>
      )}

      {isTextual && (
        <>
          <NumberInput
            label="Minimum length"
            value={validation.minLength}
            min={0}
            max={10000}
            onChange={(value) => set("minLength", value)}
          />
          <NumberInput
            label="Maximum length"
            value={validation.maxLength}
            min={0}
            max={10000}
            onChange={(value) => set("maxLength", value)}
          />
        </>
      )}

      {isPassword && (
        <>
          <NumberInput
            label="Minimum length"
            value={validation.minLength}
            min={0}
            max={1000}
            onChange={(value) => set("minLength", value)}
          />
          <NumberInput
            label="Maximum length"
            value={validation.maxLength}
            min={0}
            max={1000}
            onChange={(value) => set("maxLength", value)}
          />
          <CheckRow
            label="At least one uppercase letter"
            checked={Boolean(validation.uppercase)}
            onChange={(checked) =>
              set("uppercase", checked || undefined)
            }
          />
          <CheckRow
            label="At least one lowercase letter"
            checked={Boolean(validation.lowercase)}
            onChange={(checked) =>
              set("lowercase", checked || undefined)
            }
          />
          <CheckRow
            label="At least one number"
            checked={Boolean(validation.number)}
            onChange={(checked) =>
              set("number", checked || undefined)
            }
          />
          <CheckRow
            label="At least one special character"
            checked={Boolean(validation.special)}
            onChange={(checked) =>
              set("special", checked || undefined)
            }
          />
        </>
      )}

      {kind === "text" && (
        <Row label="Allowed characters (regular expression)">
          <input
            className="field"
            placeholder="e.g. ^[A-Za-z ]+$"
            value={validation.pattern ?? ""}
            onChange={(event) =>
              set("pattern", event.target.value || undefined)
            }
          />
        </Row>
      )}

      {component.type === "textarea" && (
        <Row label="Allowed characters (regular expression)">
          <input
            className="field"
            value={validation.pattern ?? ""}
            onChange={(event) =>
              set("pattern", event.target.value || undefined)
            }
          />
        </Row>
      )}

      {["number", "currency", "range"].includes(kind) && (
        <>
          <div className="grid grid-cols-2 gap-2">
            <NumberInput
              label="Minimum"
              value={validation.min}
              onChange={(value) => set("min", value)}
            />
            <NumberInput
              label="Maximum"
              value={validation.max}
              onChange={(value) => set("max", value)}
            />
          </div>

          {kind !== "range" && (
            <>
              <CheckRow
                label="Whole numbers only"
                checked={Boolean(validation.integer)}
                onChange={(checked) =>
                  set("integer", checked || undefined)
                }
              />
              <NumberInput
                label="Step"
                value={validation.step}
                min={0}
                step={0.01}
                onChange={(value) => set("step", value)}
              />
            </>
          )}
        </>
      )}

      {kind === "date" && (
        <>
          <Row label="Minimum date">
            <input
              type="date"
              className="field"
              value={validation.minDate ?? ""}
              onChange={(event) =>
                set("minDate", event.target.value || undefined)
              }
            />
          </Row>
          <Row label="Maximum date">
            <input
              type="date"
              className="field"
              value={validation.maxDate ?? ""}
              onChange={(event) =>
                set("maxDate", event.target.value || undefined)
              }
            />
          </Row>
        </>
      )}

      {(component.type === "checkbox" ||
        component.type === "toggle") && (
        <CheckRow
          label="Must be checked"
          checked={validation.mustBeChecked !== false}
          onChange={(checked) =>
            set("mustBeChecked", checked)
          }
        />
      )}

      {["checkboxGroup", "multiSelect", "dropdown", "tags"].includes(
        component.type
      ) || kind === "checkboxGroup" || kind === "multiSelect" ? (
        <div className="grid grid-cols-2 gap-2">
          <NumberInput
            label="Min selections"
            value={validation.minSelections}
            min={0}
            onChange={(value) =>
              set("minSelections", value)
            }
          />
          <NumberInput
            label="Max selections"
            value={validation.maxSelections}
            min={1}
            onChange={(value) =>
              set("maxSelections", value)
            }
          />
        </div>
      ) : null}

      {(component.type === "otp" || kind === "otp") && (
        <NumberInput
          label="Code length"
          value={validation.otpLength}
          min={3}
          max={10}
          onChange={(value) => set("otpLength", value)}
        />
      )}

      {(component.type === "fileUpload" || kind === "file") && (
        <>
          <Row label="Allowed file types (comma separated)">
            <input
              className="field"
              placeholder="image/*, application/pdf, .docx"
              value={(validation.fileTypes ?? []).join(", ")}
              onChange={(event) =>
                set(
                  "fileTypes",
                  event.target.value
                    .split(",")
                    .map((item) => item.trim())
                    .filter(Boolean)
                )
              }
            />
          </Row>
          <div className="grid grid-cols-2 gap-2">
            <NumberInput
              label="Max size (MB)"
              value={validation.maxFileSizeMb}
              min={0}
              step={0.5}
              onChange={(value) =>
                set("maxFileSizeMb", value)
              }
            />
            <NumberInput
              label="Max files"
              value={validation.maxFiles}
              min={1}
              onChange={(value) => set("maxFiles", value)}
            />
          </div>
        </>
      )}

      {component.type === "dateRange" && (
        <>
          <Row label="Minimum date">
            <input
              type="date"
              className="field"
              value={validation.minDate ?? ""}
              onChange={(event) =>
                set("minDate", event.target.value || undefined)
              }
            />
          </Row>
          <Row label="Maximum date">
            <input
              type="date"
              className="field"
              value={validation.maxDate ?? ""}
              onChange={(event) =>
                set("maxDate", event.target.value || undefined)
              }
            />
          </Row>
        </>
      )}

      <Row label="Match another field">
        <input
          className="field"
          placeholder="Field name, e.g. password"
          value={validation.matchField ?? ""}
          onChange={(event) =>
            set("matchField", event.target.value || undefined)
          }
        />
      </Row>

      <Row label="Validate on">
        <select
          className="field"
          value={validation.validateOn ?? "submit"}
          onChange={(event) =>
            set(
              "validateOn",
              event.target
                .value as FieldValidation["validateOn"]
            )
          }
        >
          <option value="submit">Submit</option>
          <option value="blur">Blur</option>
          <option value="change">Change</option>
        </select>
      </Row>

      <Row label="Error message">
        <input
          className="field"
          placeholder="Default message"
          value={validation.errorMessage ?? ""}
          onChange={(event) =>
            set(
              "errorMessage",
              event.target.value || undefined
            )
          }
        />
      </Row>

      <button
        type="button"
        className="flex w-full items-center justify-between text-xs font-medium text-slate-600"
        onClick={() => setOpenAppearance((value) => !value)}
      >
        Validation style
        <span>{openAppearance ? "▾" : "▸"}</span>
      </button>

      {openAppearance && (
        <div className="space-y-3 rounded-lg bg-slate-50 p-3">
          {(
            [
              ["errorColor", "Error text color", "#dc2626"],
              [
                "errorBorderColor",
                "Error border color",
                "#ef4444"
              ],
              ["successColor", "Success color", "#16a34a"],
              [
                "focusBorderColor",
                "Focus border color",
                "#4f46e5"
              ]
            ] as const
          ).map(([key, label, fallback]) => (
            <Row key={key} label={label}>
              <input
                type="color"
                className="h-8 w-full rounded border"
                value={validation[key] ?? fallback}
                onChange={(event) =>
                  set(key, event.target.value)
                }
              />
            </Row>
          ))}

          <NumberInput
            label="Error font size (px)"
            value={validation.errorFontSize}
            min={8}
            max={40}
            placeholder="12"
            onChange={(value) =>
              set("errorFontSize", value)
            }
          />

          <CheckRow
            label="Show error icon"
            checked={validation.showErrorIcon !== false}
            onChange={(checked) =>
              set("showErrorIcon", checked)
            }
          />
          <CheckRow
            label="Show success icon"
            checked={Boolean(validation.showSuccessIcon)}
            onChange={(checked) =>
              set(
                "showSuccessIcon",
                checked || undefined
              )
            }
          />
        </div>
      )}
    </section>
  );
}

export default function FieldInspector({
  component,
  components,
  onChange
}: {
  component: FieldComponent;
  components: ComponentDefinition[];
  onChange: (component: ComponentDefinition) => void;
}) {
  // The caller guarantees a field component. This guard keeps
  // the hook order stable for TypeScript.
  const validation = validationOf(component);
  const kind = inputKind(component);
  const options =
    "options" in component && component.options
      ? component.options
      : [];

  const supportsOptions =
    component.type === "dropdown" ||
    component.type === "radio" ||
    component.type === "checkboxGroup" ||
    component.type === "multiSelect" ||
    component.type === "autocomplete" ||
    (component.type === "input" &&
      ["radio", "checkboxGroup", "multiSelect", "autocomplete", "tags"].includes(
        kind
      ));

  const supportsPlaceholder =
    component.type === "textarea" ||
    component.type === "tags" ||
    component.type === "autocomplete" ||
    component.type === "input";

  const hasLabel = component.type !== "input" ||
    kind !== "hidden";

  function setRequired(
    required: boolean
  ) {
    onChange({
      ...component,
      required,
      validation: {
        ...validation,
        required
      }
    } as ComponentDefinition);
  }

  const required =
    validation.required ??
    ("required" in component ? component.required : false);

  return (
    <div className="space-y-4">
      <section className="space-y-3 rounded-xl border bg-white p-4">
        <h3 className="text-sm font-semibold">
          {component.type === "input"
            ? "Input"
            : component.type === "fileUpload"
              ? "File input"
              : component.type === "dateRange"
                ? "Date range"
                : component.type}
        </h3>

        {hasLabel && (
          <Row label="Label">
            <input
              className="field"
              value={"label" in component ? component.label : ""}
              onChange={(event) =>
                onChange({
                  ...component,
                  label: event.target.value
                } as ComponentDefinition)
              }
            />
          </Row>
        )}

        <Row label="Field name">
          <input
            className="field"
            placeholder={`Defaults to ${component.id}`}
            value={"fieldName" in component ? component.fieldName ?? "" : ""}
            onChange={(event) => {
              const next = { ...component } as FieldComponent;

              if (event.target.value.trim()) {
                (next as { fieldName?: string }).fieldName =
                  event.target.value;
              } else {
                delete (next as { fieldName?: string }).fieldName;
              }

              onChange(next);
            }}
          />
        </Row>

        {component.type === "input" && (
          <Row label="Input type">
            <select
              className="field"
              value={component.inputType ?? "text"}
              onChange={(event) =>
                onChange({
                  ...component,
                  inputType: event.target.value as InputType
                })
              }
            >
              {inputTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </Row>
        )}

        {supportsPlaceholder && (
          <Row label="Placeholder">
            <input
              className="field"
              value={
                "placeholder" in component
                  ? component.placeholder
                  : ""
              }
              onChange={(event) =>
                onChange({
                  ...component,
                  placeholder: event.target.value
                } as ComponentDefinition)
              }
            />
          </Row>
        )}

        {supportsOptions && (
          <Row label="Options (one per line)">
            <textarea
              className="field"
              rows={4}
              value={options.join("\n")}
              onChange={(event) =>
                onChange({
                  ...component,
                  options: event.target.value
                    .split("\n")
                    .map((item) => item.trim())
                    .filter(Boolean)
                } as ComponentDefinition)
              }
            />
          </Row>
        )}

        {hasLabel && (
          <CheckRow
            label="Required"
            checked={Boolean(required)}
            onChange={setRequired}
          />
        )}

        {component.type === "dropdown" && (
          <CheckRow
            label="Allow multiple values"
            checked={Boolean(component.multiple)}
            onChange={(checked) =>
              onChange({
                ...component,
                multiple: checked || undefined
              })
            }
          />
        )}

        {(component.type === "fileUpload" ||
          (component.type === "input" && kind === "file")) && (
          <>
            <CheckRow
              label="Allow multiple files"
              checked={Boolean(
                (component as { multiple?: boolean }).multiple
              )}
              onChange={(checked) =>
                onChange({
                  ...component,
                  multiple: checked || undefined
                } as ComponentDefinition)
              }
            />
            <Row label="Accepted file types">
              <input
                className="field"
                placeholder="image/*, .pdf"
                value={
                  (component as { accept?: string }).accept ?? ""
                }
                onChange={(event) =>
                  onChange({
                    ...component,
                    accept:
                      event.target.value || undefined
                  } as ComponentDefinition)
                }
              />
            </Row>
          </>
        )}

        {component.type === "fileUpload" && (
          <Row label="Upload kind">
            <select
              className="field"
              value={component.kind}
              onChange={(event) =>
                onChange({
                  ...component,
                  kind: event.target
                    .value as typeof component.kind
                })
              }
            >
              <option value="file">General file</option>
              <option value="image">Image</option>
              <option value="video">Video</option>
              <option value="audio">Audio</option>
              <option value="document">Document</option>
              <option value="avatar">Profile picture</option>
            </select>
          </Row>
        )}

        {component.type === "otp" && (
          <Row label="Number of digits">
            <input
              type="number"
              min={3}
              max={10}
              className="field"
              value={component.length}
              onChange={(event) =>
                onChange({
                  ...component,
                  length: Math.min(
                    10,
                    Math.max(3, Number(event.target.value) || 6)
                  )
                })
              }
            />
          </Row>
        )}

        {component.type === "rating" && (
          <Row label="Maximum stars">
            <input
              type="number"
              min={3}
              max={10}
              className="field"
              value={component.max}
              onChange={(event) =>
                onChange({
                  ...component,
                  max: Math.min(
                    10,
                    Math.max(3, Number(event.target.value) || 5)
                  )
                })
              }
            />
          </Row>
        )}

        {(component.type === "radio" ||
          component.type === "checkboxGroup") && (
          <Row label="Direction">
            <select
              className="field"
              value={component.direction ?? "column"}
              onChange={(event) =>
                onChange({
                  ...component,
                  direction: event.target.value as
                    | "row"
                    | "column"
                })
              }
            >
              <option value="column">Vertical</option>
              <option value="row">Horizontal</option>
            </select>
          </Row>
        )}

        {(component.type === "checkbox" ||
          component.type === "toggle") && (
          <CheckRow
            label="Checked by default"
            checked={component.checked}
            onChange={(checked) =>
              onChange({ ...component, checked })
            }
          />
        )}

        {(component.type === "checkbox" ||
          component.type === "toggle") &&
          false}

        {"defaultValue" in component && (
          <Row label="Default value">
            <input
              className="field"
              value={component.defaultValue ?? ""}
              onChange={(event) =>
                onChange({
                  ...component,
                  defaultValue:
                    event.target.value || undefined
                })
              }
            />
          </Row>
        )}

        {kind === "password" && component.type === "input" && (
          <>
            <CheckRow
              label="Show password toggle"
              checked={component.showPasswordToggle !== false}
              onChange={(checked) =>
                onChange({
                  ...component,
                  showPasswordToggle: checked
                })
              }
            />
            <CheckRow
              label="Show strength indicator"
              checked={component.showStrength !== false}
              onChange={(checked) =>
                onChange({
                  ...component,
                  showStrength: checked
                })
              }
            />
            <CheckRow
              label="Show requirements"
              checked={component.showRequirements !== false}
              onChange={(checked) =>
                onChange({
                  ...component,
                  showRequirements: checked
                })
              }
            />
          </>
        )}

        {"bindVariable" in component && (
          <Row label="Write value to variable">
            <input
              className="field"
              placeholder="Optional variable name"
              value={component.bindVariable ?? ""}
              onChange={(event) =>
                onChange({
                  ...component,
                  bindVariable:
                    event.target.value || undefined
                } as ComponentDefinition)
              }
            />
          </Row>
        )}
      </section>

      <ValidationSection
        component={component}
        validation={validation}
        onChange={(next) =>
          onChange({
            ...component,
            validation: next
          } as ComponentDefinition)
        }
      />
    </div>
  );
}

export function fieldComponentGuard(
  component: ComponentDefinition
): component is FieldComponent {
  return isFieldComponent(component);
}

export function fieldLabelOf(
  component: FieldComponent
): string {
  return fieldNameOf(component);
}
