"use client";

import { useState } from "react";

import {
  buildFormBody,
  collectFormFields,
  defaultFormValues,
  fieldNameOf,
  fieldValueType,
  isSensitiveField
} from "@/lib/forms";

import type { ComponentDefinition } from "@/lib/model";

type FormComponent = Extract<
  ComponentDefinition,
  { type: "form" }
>;

interface Props {
  component: FormComponent;
  components: ComponentDefinition[];
  onChange: (component: FormComponent) => void;
}

type BodyField = NonNullable<FormComponent["bodyFields"]>[number];

const typeLabels: Record<BodyField["type"], string> = {
  string: "String",
  number: "Number",
  boolean: "Boolean",
  array: "Array",
  object: "Object"
};

export default function JsonBodyBuilder({
  component,
  components,
  onChange
}: Props) {
  const [showPreview, setShowPreview] = useState(false);
  const fields = collectFormFields(components, component.key);
  const mappings = component.bodyFields ?? [];
  const format = component.requestFormat ?? "json";

  function updateMappings(next: BodyField[]) {
    onChange({
      ...component,
      bodyFields: next.length > 0 ? next : undefined
    });
  }

  function addField(kind: "field" | "object" | "array") {
    const firstField = fields.find((field) => {
      const fieldType = fieldValueType(field);

      if (kind === "array") return fieldType === "array";

      if (kind === "object") return false;

      return fieldType !== "array";
    });

    const name = firstField ? fieldNameOf(firstField) : "";

    const row: BodyField =
      kind === "field"
        ? {
            key: name || "field",
            source: name,
            type: firstField
              ? (fieldValueType(firstField) === "number"
                  ? "number"
                  : fieldValueType(firstField) === "boolean"
                    ? "boolean"
                    : "string")
              : "string"
          }
        : kind === "object"
          ? {
              key: "address",
              source: "",
              type: "object"
            }
          : {
              key: "items",
              source: name,
              type: "array"
            };

    updateMappings([...mappings, row]);
  }

  function updateRow(
    index: number,
    changes: Partial<BodyField>
  ) {
    updateMappings(
      mappings.map((row, rowIndex) =>
        rowIndex === index ? { ...row, ...changes } : row
      )
    );
  }

  function preview() {
    const sampleValues = defaultFormValues(
      components,
      component.key
    );

    for (const field of fields) {
      if (isSensitiveField(field)) {
        sampleValues[fieldNameOf(field)] = "sample-password";
      }

      const name = fieldNameOf(field);

      if (
        sampleValues[name] === "" &&
        fieldValueType(field) === "string"
      ) {
        sampleValues[name] = `Sample ${name}`;
      }
    }

    const body = buildFormBody({
      fields,
      values: sampleValues,
      mappings,
      autoCollect: component.autoCollect ?? true,
      format: "json",
      maskPasswords: true
    });

    return JSON.stringify(body.maskedJson ?? {}, null, 2);
  }

  const hasFileField = fields.some(
    (field) =>
      field.type === "fileUpload" ||
      (field.type === "input" &&
        field.inputType === "file")
  );

  return (
    <section className="space-y-3 rounded-xl border bg-white p-4">
      <h3 className="text-sm font-semibold">Form data</h3>

      <label className="property">
        Format

        <select
          className="field"
          value={format}
          onChange={(event) =>
            onChange({
              ...component,
              requestFormat: event.target
                .value as FormComponent["requestFormat"]
            })
          }
        >
          <option value="json">JSON</option>
          <option value="multipart">
            Multipart FormData
          </option>
          <option value="urlencoded">URL encoded</option>
        </select>
      </label>

      {hasFileField && format === "json" && (
        <p className="rounded-lg bg-amber-50 p-2 text-[11px] leading-4 text-amber-700">
          This form has a file field. Multipart FormData is
          recommended for file uploads.
          <button
            type="button"
            className="ml-1 font-semibold underline"
            onClick={() =>
              onChange({
                ...component,
                requestFormat: "multipart"
              })
            }
          >
            Use Multipart
          </button>
        </p>
      )}

      <label className="check">
        <input
          type="checkbox"
          checked={component.autoCollect ?? true}
          onChange={(event) =>
            onChange({
              ...component,
              autoCollect: event.target.checked
            })
          }
        />
        Automatically collect fields
      </label>

      {fields.length === 0 && (
        <p className="text-xs text-slate-500">
          Add inputs inside this form to build the request
          body.
        </p>
      )}

      {mappings.length > 0 && (
        <div className="space-y-2">
          <div className="grid grid-cols-[1fr_1fr_88px_20px] gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            <span>JSON key</span>
            <span>Value source</span>
            <span>Type</span>
            <span />
          </div>

          {mappings.map((row, index) => (
            <div
              key={index}
              className="grid grid-cols-[1fr_1fr_88px_20px] gap-1"
            >
              <input
                className="field px-1.5 py-1 text-xs"
                aria-label="JSON key"
                placeholder="key or address.city"
                value={row.key}
                onChange={(event) =>
                  updateRow(index, {
                    key: event.target.value
                  })
                }
              />

              <input
                className="field px-1.5 py-1 text-xs"
                aria-label="Value source"
                list={`form-fields-${component.key}`}
                placeholder="Field name"
                value={row.source}
                onChange={(event) =>
                  updateRow(index, {
                    source: event.target.value
                  })
                }
              />

              <select
                className="field px-1 py-1 text-xs"
                aria-label="Body type"
                value={row.type}
                onChange={(event) =>
                  updateRow(index, {
                    type: event.target
                      .value as BodyField["type"]
                  })
                }
              >
                {Object.entries(typeLabels).map(
                  ([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  )
                )}
              </select>

              <button
                type="button"
                aria-label="Remove body field"
                className="text-slate-400 hover:text-red-600"
                onClick={() =>
                  updateMappings(
                    mappings.filter(
                      (_, rowIndex) =>
                        rowIndex !== index
                    )
                  )
                }
              >
                ×
              </button>
            </div>
          ))}

          <datalist id={`form-fields-${component.key}`}>
            {fields.map((field) => (
              <option
                key={field.key}
                value={fieldNameOf(field)}
              />
            ))}
          </datalist>
        </div>
      )}

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          className="btn-small"
          onClick={() => addField("field")}
        >
          + Add field
        </button>
        <button
          type="button"
          className="btn-small"
          onClick={() => addField("object")}
        >
          + Add object
        </button>
        <button
          type="button"
          className="btn-small"
          onClick={() => addField("array")}
        >
          + Add array
        </button>
      </div>

      <p className="text-[11px] leading-4 text-slate-400">
        Use dots in a key for nested objects, for example
        address.city. Passwords are masked in previews.
      </p>

      <button
        type="button"
        className="btn-secondary w-full"
        onClick={() => setShowPreview((value) => !value)}
      >
        {showPreview ? "Hide JSON preview" : "Preview JSON"}
      </button>

      {showPreview && (
        <pre className="max-h-64 overflow-auto rounded-lg bg-slate-900 p-3 text-[11px] leading-4 text-emerald-200">
          {preview()}
        </pre>
      )}
    </section>
  );
}
