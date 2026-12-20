import type {
  ComponentDefinition,
  FieldValidation
} from "./model";

import { getPath } from "./data";

export type FieldComponent = Extract<
  ComponentDefinition,
  {
    type:
      | "input"
      | "textarea"
      | "checkbox"
      | "dropdown"
      | "radio"
      | "checkboxGroup"
      | "toggle"
      | "rating"
      | "tags"
      | "multiSelect"
      | "autocomplete"
      | "fileUpload"
      | "otp"
      | "dateRange";
  }
>;

const fieldTypes = new Set([
  "input",
  "textarea",
  "checkbox",
  "dropdown",
  "radio",
  "checkboxGroup",
  "toggle",
  "rating",
  "tags",
  "multiSelect",
  "autocomplete",
  "fileUpload",
  "otp",
  "dateRange"
]);

export function isFieldComponent(
  component: ComponentDefinition
): component is FieldComponent {
  return fieldTypes.has(component.type);
}

export function fieldNameOf(component: FieldComponent): string {
  return component.fieldName ?? component.id;
}

export function inputKind(component: FieldComponent): string {
  if (component.type === "input") {
    return component.inputType ?? "text";
  }

  return component.type;
}

export function isSensitiveField(
  component: FieldComponent
): boolean {
  return (
    component.type === "input" &&
    component.inputType === "password"
  );
}

export type FieldValueType =
  | "string"
  | "number"
  | "boolean"
  | "array";

export function fieldValueType(
  component: FieldComponent
): FieldValueType {
  const kind = inputKind(component);

  if (
    ["number", "currency", "range", "rating"].includes(kind)
  ) {
    return "number";
  }

  if (["checkbox", "toggle"].includes(component.type)) {
    return "boolean";
  }

  if (
    ["checkboxGroup", "multiSelect", "tags"].includes(
      component.type
    )
  ) {
    return "array";
  }

  return "string";
}

export function validationOf(
  component: ComponentDefinition
): FieldValidation {
  const validation = (
    component as { validation?: FieldValidation }
  ).validation;

  return validation ?? {};
}

/*
 * Collect every form field below a form, in document order.
 * Nested forms cannot exist, so depth is not a concern.
 */
export function collectFormFields(
  components: ComponentDefinition[],
  formKey: string
): FieldComponent[] {
  const inside = new Set<string>();

  let changed = true;

  while (changed) {
    changed = false;

    for (const component of components) {
      if (component.parent === null) continue;

      if (
        component.parent === formKey ||
        inside.has(component.parent)
      ) {
        if (!inside.has(component.key)) {
          inside.add(component.key);
          changed = true;
        }
      }
    }
  }

  return components.filter(
    (component): component is FieldComponent =>
      inside.has(component.key) && isFieldComponent(component)
  );
}

export function defaultFieldValue(
  component: FieldComponent
): unknown {
  const kind = inputKind(component);

  if (component.type === "checkbox") return component.checked;

  if (component.type === "toggle") return component.checked;

  if (component.type === "rating") return 0;

  if (
    ["checkboxGroup", "multiSelect", "tags"].includes(
      component.type
    )
  ) {
    return [];
  }

  if (component.type === "fileUpload") return [];

  if (component.type === "dateRange") {
    return { start: "", end: "" };
  }

  if (component.type === "dropdown") {
    return (component as { multiple?: boolean }).multiple
      ? []
      : "";
  }

  if (component.type === "input") {
    if (kind === "number" || kind === "currency") {
      return component.defaultValue
        ? Number(component.defaultValue)
        : "";
    }

    if (kind === "range") {
      return component.defaultValue
        ? Number(component.defaultValue)
        : 50;
    }

    if (kind === "color") {
      return component.defaultValue || "#4f46e5";
    }

    return component.defaultValue ?? "";
  }

  if (component.type === "radio") {
    return component.defaultValue ?? "";
  }

  return "";
}

export function defaultFormValues(
  components: ComponentDefinition[],
  formKey: string
): Record<string, unknown> {
  const values: Record<string, unknown> = {};

  for (const field of collectFormFields(components, formKey)) {
    values[fieldNameOf(field)] = defaultFieldValue(field);
  }

  return values;
}

function isEmptyValue(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    value === "" ||
    (Array.isArray(value) && value.length === 0)
  );
}

function isCheckedLike(component: FieldComponent): boolean {
  return (
    component.type === "checkbox" ||
    component.type === "toggle"
  );
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_PATTERN = /^\+?[0-9][0-9\s\-().]{5,19}$/;

/*
 * Validate one field value. Returns an error message or null.
 * allValues is keyed by field name so matchField can compare.
 */
export function validateFieldValue(
  component: FieldComponent,
  value: unknown,
  allValues: Record<string, unknown> = {}
): string | null {
  const validation = validationOf(component);
  const required =
    validation.required ??
    ("required" in component ? component.required : false);
  const kind = inputKind(component);
  const fallback = validation.errorMessage?.trim();

  if (kind === "hidden") return null;

  if (isCheckedLike(component)) {
    const mustBeChecked =
      validation.mustBeChecked ?? required;

    if (mustBeChecked && value !== true) {
      return fallback || "This field must be checked.";
    }

    return null;
  }

  if (required && isEmptyValue(value)) {
    return fallback || "This field is required.";
  }

  if (isEmptyValue(value)) {
    if (
      kind === "checkboxGroup" ||
      kind === "multiSelect" ||
      kind === "rating"
    ) {
      return null;
    }

    if (component.type === "tags") return null;

    return null;
  }

  if (component.type === "input") {
    const text = String(value);

    if (kind === "email" || validation.emailFormat) {
      if (!EMAIL_PATTERN.test(text)) {
        return fallback || "Enter a valid email address.";
      }
    }

    if (kind === "url" || validation.urlFormat) {
      try {
        const url = new URL(text);

        if (
          !["http:", "https:"].includes(url.protocol) ||
          (validation.httpsOnly && url.protocol !== "https:")
        ) {
          return fallback || "Enter a valid URL.";
        }

        if (
          validation.allowedProtocols &&
          validation.allowedProtocols.length > 0 &&
          !validation.allowedProtocols.includes(
            url.protocol as "http:" | "https:"
          )
        ) {
          return fallback || "Enter a valid URL.";
        }
      } catch {
        return fallback || "Enter a valid URL.";
      }
    }

    if (
      kind === "tel" &&
      validation.phoneFormat !== false &&
      !PHONE_PATTERN.test(text)
    ) {
      if (validation.phoneFormat) {
        return fallback || "Enter a valid phone number.";
      }
    }

    if (
      kind === "number" ||
      kind === "currency" ||
      kind === "range"
    ) {
      const numeric = Number(text);

      if (Number.isNaN(numeric)) {
        return fallback || "Enter a valid number.";
      }

      if (validation.integer && !Number.isInteger(numeric)) {
        return fallback || "Enter a whole number.";
      }

      if (
        validation.min !== undefined &&
        numeric < validation.min
      ) {
        return (
          fallback ||
          `Enter a value of at least ${validation.min}.`
        );
      }

      if (
        validation.max !== undefined &&
        numeric > validation.max
      ) {
        return (
          fallback ||
          `Enter a value of at most ${validation.max}.`
        );
      }

      if (
        validation.step !== undefined &&
        validation.step > 0 &&
        validation.min !== undefined
      ) {
        const steps =
          (numeric - validation.min) / validation.step;

        if (Math.abs(steps - Math.round(steps)) > 1e-6) {
          return (
            fallback ||
            `Enter a value in steps of ${validation.step}.`
          );
        }
      }
    }

    if (kind === "date") {
      if (
        validation.minDate &&
        text < validation.minDate
      ) {
        return (
          fallback ||
          `Choose a date on or after ${validation.minDate}.`
        );
      }

      if (
        validation.maxDate &&
        text > validation.maxDate
      ) {
        return (
          fallback ||
          `Choose a date on or before ${validation.maxDate}.`
        );
      }
    }

    if (kind === "password") {
      if (
        validation.minLength !== undefined &&
        text.length < validation.minLength
      ) {
        return (
          fallback ||
          `Use at least ${validation.minLength} characters.`
        );
      }

      if (
        validation.maxLength !== undefined &&
        text.length > validation.maxLength
      ) {
        return (
          fallback ||
          `Use at most ${validation.maxLength} characters.`
        );
      }

      if (validation.uppercase && !/[A-Z]/.test(text)) {
        return fallback || "Add at least one uppercase letter.";
      }

      if (validation.lowercase && !/[a-z]/.test(text)) {
        return fallback || "Add at least one lowercase letter.";
      }

      if (validation.number && !/[0-9]/.test(text)) {
        return fallback || "Add at least one number.";
      }

      if (
        validation.special &&
        !/[^A-Za-z0-9]/.test(text)
      ) {
        return (
          fallback ||
          "Add at least one special character."
        );
      }
    }

    if (kind === "otp") {
      const length = validation.otpLength ?? 6;

      if (!new RegExp(`^\\d{${length}}$`).test(text)) {
        return (
          fallback || `Enter the ${length}-digit code.`
        );
      }
    }

    if (kind === "currency") {
      // Already checked as a number above.
    }
  }

  if (
    component.type !== "checkbox" &&
    component.type !== "toggle"
  ) {
    const text = String(value);

    if (
      validation.minLength !== undefined &&
      text.length < validation.minLength
    ) {
      return (
        fallback ||
        `Use at least ${validation.minLength} characters.`
      );
    }

    if (
      validation.maxLength !== undefined &&
      text.length > validation.maxLength
    ) {
      return (
        fallback ||
        `Use at most ${validation.maxLength} characters.`
      );
    }

    if (validation.pattern) {
      try {
        if (!new RegExp(validation.pattern).test(text)) {
          return fallback || "Enter a valid value.";
        }
      } catch {
        // An invalid pattern cannot reject the value.
      }
    }
  }

  if (component.type === "otp") {
    const length = component.length ??
      validation.otpLength ?? 6;

    if (!/^\d+$/.test(String(value))) {
      return fallback || "Use numbers only.";
    }

    if (String(value).length !== length) {
      return (
        fallback || `Enter the ${length}-digit code.`
      );
    }
  }

  if (
    component.type === "checkboxGroup" ||
    component.type === "multiSelect"
  ) {
    const selected = Array.isArray(value) ? value.length : 0;

    if (
      validation.minSelections !== undefined &&
      selected < validation.minSelections
    ) {
      return (
        fallback ||
        `Select at least ${validation.minSelections} options.`
      );
    }

    if (
      validation.maxSelections !== undefined &&
      selected > validation.maxSelections
    ) {
      return (
        fallback ||
        `Select at most ${validation.maxSelections} options.`
      );
    }
  }

  if (
    component.type === "tags" &&
    validation.maxSelections !== undefined &&
    Array.isArray(value) &&
    value.length > validation.maxSelections
  ) {
    return (
      fallback ||
      `Add at most ${validation.maxSelections} items.`
    );
  }

  if (component.type === "dropdown" && component.multiple) {
    const selected = Array.isArray(value) ? value.length : 0;

    if (
      validation.minSelections !== undefined &&
      selected < validation.minSelections
    ) {
      return (
        fallback ||
        `Select at least ${validation.minSelections} options.`
      );
    }

    if (
      validation.maxSelections !== undefined &&
      selected > validation.maxSelections
    ) {
      return (
        fallback ||
        `Select at most ${validation.maxSelections} options.`
      );
    }
  }

  if (component.type === "fileUpload") {
    const files = Array.isArray(value) ? value : value ? [value] : [];

    if (required && files.length === 0) {
      return fallback || "Choose a file.";
    }

    const maxFiles = validation.maxFiles ?? 1;

    if (files.length > maxFiles) {
      return fallback || `Choose up to ${maxFiles} files.`;
    }

    for (const file of files) {
      if (
        validation.maxFileSizeMb !== undefined &&
        (file as { size?: number })?.size !== undefined &&
        (file as { size: number }).size >
          validation.maxFileSizeMb * 1024 * 1024
      ) {
        return (
          fallback ||
          `File must be ${validation.maxFileSizeMb} MB or smaller.`
        );
      }

      const type = String(
        (file as { type?: string })?.type ?? ""
      );

      if (
        validation.fileTypes &&
        validation.fileTypes.length > 0
      ) {
        const allowed = validation.fileTypes.some(
          (entry) =>
            entry === "*" ||
            entry.endsWith("/*")
              ? type.startsWith(entry.slice(0, -1))
              : type === entry ||
                String(
                  (file as { name?: string })?.name ?? ""
                ).toLowerCase().endsWith(entry.toLowerCase())
        );

        if (!allowed) {
          return fallback || "Choose a supported file type.";
        }
      }
    }
  }

  if (component.type === "dateRange") {
    const range = value as { start?: string; end?: string };

    if (
      required &&
      (!range?.start || !range?.end)
    ) {
      return fallback || "Choose a start and end date.";
    }

    if (
      range?.start &&
      range?.end &&
      range.start > range.end
    ) {
      return (
        fallback || "The end date must come after the start date."
      );
    }
  }

  if (validation.matchField) {
    const other = allValues[validation.matchField];

    if (String(value) !== String(other ?? "")) {
      return fallback || "Values do not match.";
    }
  }

  return null;
}

export function validateFields(
  fields: FieldComponent[],
  values: Record<string, unknown>
): Record<string, string> {
  const errors: Record<string, string> = {};

  for (const field of fields) {
    const name = fieldNameOf(field);
    const error = validateFieldValue(
      field,
      values[name],
      values
    );

    if (error) errors[name] = error;
  }

  return errors;
}

export interface BodyFieldMapping {
  key: string;
  source: string;
  type: "string" | "number" | "boolean" | "array" | "object";
}

function setNested(
  target: Record<string, unknown>,
  dottedKey: string,
  value: unknown
) {
  const parts = dottedKey.split(".");
  let current = target;

  for (let index = 0; index < parts.length - 1; index++) {
    const part = parts[index];
    const next = current[part];

    if (
      next === null ||
      next === undefined ||
      typeof next !== "object" ||
      Array.isArray(next)
    ) {
      current[part] = {};
    }

    current = current[part] as Record<string, unknown>;
  }

  current[parts[parts.length - 1]] = value;
}

function coerce(value: unknown, type: BodyFieldMapping["type"]) {
  switch (type) {
    case "number": {
      const numeric = Number(value);
      return Number.isNaN(numeric) ? 0 : numeric;
    }

    case "boolean":
      return (
        value === true ||
        value === "true" ||
        value === "on" ||
        value === 1
      );

    case "array":
      if (Array.isArray(value)) return value;

      if (value === undefined || value === null || value === "")
        return [];

      return String(value)
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);

    case "object":
      return value ?? {};

    default:
      if (value === undefined || value === null) return "";

      return typeof value === "string"
        ? value
        : String(value);
  }
}

export interface RequestBody {
  format: "json" | "multipart" | "urlencoded";
  json?: Record<string, unknown>;
  formData?: FormData;
  urlencoded?: URLSearchParams;
  maskedJson?: Record<string, unknown>;
}

/*
 * Build the request body of a form from its fields and the
 * optional visual mapping. Passwords are masked only in the
 * preview copy, never in the outgoing body.
 */
export function buildFormBody(options: {
  fields: FieldComponent[];
  values: Record<string, unknown>;
  mappings?: BodyFieldMapping[];
  autoCollect?: boolean;
  format?: "json" | "multipart" | "urlencoded";
  maskPasswords?: boolean;
}): RequestBody {
  const {
    fields,
    values,
    mappings = [],
    autoCollect = true,
    format = "json",
    maskPasswords = false
  } = options;

  const byName = new Map(
    fields.map((field) => [fieldNameOf(field), field])
  );

  const json: Record<string, unknown> = {};
  const masked: Record<string, unknown> = {};
  const usedSources = new Set<string>();

  for (const mapping of mappings) {
    const field = byName.get(mapping.source);
    const sensitive = field
      ? isSensitiveField(field)
      : false;

    let raw: unknown;

    if (field) {
      raw = values[mapping.source];
    } else if (mapping.source.includes(".")) {
      raw = getPath(values, mapping.source);
    } else {
      raw = values[mapping.source];
    }

    const coerced = coerce(raw, mapping.type);

    setNested(json, mapping.key, coerced);

    setNested(
      masked,
      mapping.key,
      sensitive
        ? mapping.type === "array"
          ? Array.isArray(coerced)
            ? coerced.map(() => "********")
            : []
          : "********"
        : coerced
    );

    usedSources.add(mapping.source);
  }

  if (autoCollect) {
    for (const field of fields) {
      const name = fieldNameOf(field);

      if (usedSources.has(name)) continue;

      if (mappings.some((item) => item.key === name)) {
        continue;
      }

      const type = fieldValueType(field);
      const raw = values[name];
      const coerced = coerce(raw, type);

      json[name] = coerced;
      masked[name] = isSensitiveField(field)
        ? "********"
        : coerced;
    }
  }

  if (format === "json" || maskPasswords) {
    // Continue below to build the other formats too.
  }

  const result: RequestBody = {
    format,
    json,
    maskedJson: masked
  };

  if (format === "multipart") {
    const formData = new FormData();

    for (const field of fields) {
      const name = fieldNameOf(field);

      if (
        mappings.length > 0 &&
        !usedSources.has(name) &&
        !mappings.some((item) => item.key === name)
      ) {
        continue;
      }

      const value = values[name];

      if (value === undefined || value === null) continue;

      if (Array.isArray(value)) {
        for (const item of value) {
          if (item instanceof File) {
            formData.append(name, item);
          } else {
            formData.append(
              name,
              typeof item === "object"
                ? JSON.stringify(item)
                : String(item)
            );
          }
        }
      } else if (value instanceof File) {
        formData.append(name, value);
      } else if (typeof value === "object") {
        formData.append(name, JSON.stringify(value));
      } else {
        formData.append(name, String(value));
      }
    }

    for (const mapping of mappings) {
      const value = getPath(json, mapping.key);

      if (value === undefined) continue;

      if (typeof value === "object" && value !== null) {
        formData.append(mapping.key, JSON.stringify(value));
      } else {
        formData.append(mapping.key, String(value));
      }
    }

    result.formData = formData;
  }

  if (format === "urlencoded") {
    const encoded = new URLSearchParams();

    const flatten = (
      value: unknown,
      prefix: string
    ): void => {
      if (value === undefined || value === null) return;

      if (
        typeof value === "object" &&
        !Array.isArray(value) &&
        !(value instanceof File)
      ) {
        for (const [key, child] of Object.entries(
          value as Record<string, unknown>
        )) {
          flatten(child, prefix ? `${prefix}.${key}` : key);
        }

        return;
      }

      if (Array.isArray(value)) {
        for (const item of value) {
          encoded.append(
            prefix,
            typeof item === "object"
              ? JSON.stringify(item)
              : String(item)
          );
        }

        return;
      }

      encoded.append(
        prefix,
        value instanceof File ? value.name : String(value)
      );
    };

    flatten(json, "");
    result.urlencoded = encoded;
  }

  return result;
}

export function maskPreviewJson(
  body: RequestBody
): Record<string, unknown> {
  return body.maskedJson ?? body.json ?? {};
}

/*
 * Validation hint shown next to a password field.
 */
export function passwordRequirements(
  value: string,
  validation: FieldValidation
): Array<{ label: string; met: boolean }> {
  const checks: Array<{ label: string; met: boolean }> = [];

  if (validation.minLength !== undefined) {
    checks.push({
      label: `Minimum ${validation.minLength} characters`,
      met: value.length >= validation.minLength
    });
  }

  if (validation.uppercase) {
    checks.push({
      label: "At least one uppercase letter",
      met: /[A-Z]/.test(value)
    });
  }

  if (validation.lowercase) {
    checks.push({
      label: "At least one lowercase letter",
      met: /[a-z]/.test(value)
    });
  }

  if (validation.number) {
    checks.push({
      label: "At least one number",
      met: /[0-9]/.test(value)
    });
  }

  if (validation.special) {
    checks.push({
      label: "At least one special character",
      met: /[^A-Za-z0-9]/.test(value)
    });
  }

  return checks;
}
