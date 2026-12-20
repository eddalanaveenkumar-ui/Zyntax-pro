"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode
} from "react";

import { Eye, EyeOff, Star, X } from "lucide-react";

import {
  buildFormBody,
  collectFormFields,
  defaultFieldValue,
  defaultFormValues,
  fieldNameOf,
  fieldValueType,
  inputKind,
  passwordRequirements,
  validateFieldValue,
  validationOf,
  type FieldComponent
} from "./forms";

import { isValidExternalUrl } from "./data";

import type { ComponentDefinition } from "./model";
import type { RenderContext } from "./registry";

import {
  useRuntime,
  type FormSubmitPayload
} from "./runtime-context";

type FormComponent = Extract<
  ComponentDefinition,
  { type: "form" }
>;

interface FormContextValue {
  values: Record<string, unknown>;
  errors: Record<string, string>;
  editing: boolean;
  submitting: boolean;
  setValue: (name: string, value: unknown) => void;
  blur: (name: string) => void;
}

const FormContext = createContext<FormContextValue | null>(
  null
);

function alignValue(
  align: FormComponent["align"]
): CSSProperties["alignItems"] {
  switch (align) {
    case "center":
      return "center";
    case "end":
      return "flex-end";
    case "start":
      return "flex-start";
    default:
      return "stretch";
  }
}

/*
 * Form element with run-time validation, request body building
 * and the visual layout options. In design mode it renders as a
 * static preview.
 */
export function FormControl({
  component,
  allComponents,
  editing,
  submitLabel,
  editorContext,
  children
}: {
  component: FormComponent;
  allComponents: ComponentDefinition[];
  editing: boolean;
  submitLabel: string;
  editorContext?: RenderContext;
  children: ReactNode;
}) {
  const runtime = useRuntime();
  const formRef = useRef<HTMLFormElement>(null);
  const submitDrag = useRef<{ pointerId: number; startX: number; startY: number; x: number; y: number } | null>(null);

  const fields = useMemo(
    () => collectFormFields(allComponents, component.key),
    [allComponents, component.key]
  );

  const [values, setValues] = useState<
    Record<string, unknown>
  >(() => defaultFormValues(allComponents, component.key));
  const valuesRef = useRef(values);
  const [errors, setErrors] = useState<
    Record<string, string>
  >({});
  const [submitting, setSubmitting] = useState(false);

  const layout = component.formLayout ?? "free";
  const autoLayout = layout !== "free";
  const validateOn = component.validateOn ?? "submit";

  const signature = fields
    .map((field) => `${field.key}:${fieldNameOf(field)}:${field.type}`)
    .join("|");

  useEffect(() => {
    setValues((current) => {
      const next: Record<string, unknown> = {};

      for (const field of fields) {
        const name = fieldNameOf(field);
        next[name] =
          name in current
            ? current[name]
            : defaultFieldValue(field);
      }

      valuesRef.current = next;
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  function updateValues(next: Record<string, unknown>) {
    valuesRef.current = next;
    setValues(next);
  }

  const contextValue: FormContextValue = {
    values,
    errors,
    editing,
    submitting,
    setValue: (name, value) => {
      const next = { ...valuesRef.current, [name]: value };
      updateValues(next);

      const field = fields.find(
        (item) => fieldNameOf(item) === name
      );

      if (!field) return;

      const mode = validationOf(field).validateOn ?? validateOn;

      if (mode === "change" && !editing) {
        const error = validateFieldValue(
          field,
          value,
          next
        );

        setErrors((current) => {
          const copy = { ...current };

          if (error) copy[name] = error;
          else delete copy[name];

          return copy;
        });
      }
    },
    blur: (name) => {
      if (editing) return;

      const field = fields.find(
        (item) => fieldNameOf(item) === name
      );

      if (!field) return;

      const mode = validationOf(field).validateOn ?? validateOn;

      if (mode === "submit") return;

      const error = validateFieldValue(
        field,
        valuesRef.current[name],
        valuesRef.current
      );

      setErrors((current) => {
        const copy = { ...current };

        if (error) copy[name] = error;
        else delete copy[name];

        return copy;
      });
    }
  };

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (editing || submitting || !runtime) return;

    const found: Record<string, string> = {};

    for (const field of fields) {
      const name = fieldNameOf(field);
      const error = validateFieldValue(
        field,
        valuesRef.current[name],
        valuesRef.current
      );

      if (error) found[name] = error;
    }

    setErrors(found);

    const firstInvalid = Object.keys(found)[0];

    if (firstInvalid) {
      const element = formRef.current?.querySelector<
        HTMLElement
      >(`[data-field-name="${firstInvalid}"]`);

      element?.focus();
      return;
    }

    const format = component.requestFormat ?? "json";
    const body = buildFormBody({
      fields,
      values: valuesRef.current,
      mappings: component.bodyFields,
      autoCollect: component.autoCollect ?? true,
      format
    });

    let payloadBody: unknown = body.json ?? {};

    if (format === "multipart") {
      payloadBody = body.formData;
    } else if (format === "urlencoded") {
      payloadBody = body.urlencoded;
    }

    const payload: FormSubmitPayload = {
      format,
      body: payloadBody,
      values: { ...valuesRef.current },
      fields: fields.map((field) => ({
        name: fieldNameOf(field),
        type: fieldValueType(field)
      }))
    };

    setSubmitting(true);

    try {
      if (component.onSubmit.length > 0) {
        await runtime.runWorkflow(
          component.onSubmit,
          payload
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  let contentStyle: CSSProperties;

  if (layout === "vertical" || layout === "horizontal") {
    contentStyle = {
      position: "relative",
      display: "flex",
      flexDirection: layout === "vertical" ? "column" : "row",
      gap: component.gap,
      alignItems: autoLayout
        ? alignValue(component.align)
        : "stretch",
      flexWrap: layout === "horizontal" ? "wrap" : undefined,
      minWidth: 0
    };
  } else if (layout === "grid") {
    contentStyle = {
      position: "relative",
      display: "grid",
      gridTemplateColumns:
        "repeat(auto-fit, minmax(180px, 1fr))",
      gap: component.gap,
      alignItems: alignValue(component.align),
      minWidth: 0
    };
  } else {
    contentStyle = {
      position: "relative",
      display: "flex",
      flexDirection: component.direction,
      gap: component.gap,
      flexWrap: "wrap",
      minWidth: 0
    };
  }

  return (
    <form
      ref={formRef}
      noValidate
      data-form-key={component.key}
      className={
        editing
          ? "rounded-lg border border-dashed border-indigo-300"
          : ""
      }
      onSubmit={handleSubmit}
      onKeyDown={(event: KeyboardEvent<HTMLFormElement>) => {
        if (editing) return;

        if (
          event.key === "Enter" &&
          component.submitOnEnter === false &&
          event.target instanceof HTMLInputElement &&
          (event.target as HTMLInputElement).type !==
            "submit"
        ) {
          event.preventDefault();
        }
      }}
    >
      <div style={{ ...contentStyle, position: "relative", minHeight: 80 }}>
        <FormContext.Provider value={contextValue}>
          {children}
        </FormContext.Provider>
        <button
          type={editing ? "button" : "submit"}
          className="btn-primary"
          disabled={!editing && submitting}
          style={{
            position: "absolute",
            left: component.submitBounds?.x ?? 0,
            top: component.submitBounds?.y ?? 0,
            width: component.submitBounds?.width ?? 108,
            height: component.submitBounds?.height ?? 40,
            touchAction: editing ? "none" : undefined
          }}
          onPointerDown={editing ? (event) => {
            event.preventDefault();
            event.stopPropagation();
            const bounds = formRef.current?.getBoundingClientRect();
            if (!bounds) return;
            submitDrag.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, x: component.submitBounds?.x ?? 0, y: component.submitBounds?.y ?? 0 };
            event.currentTarget.setPointerCapture(event.pointerId);
          } : undefined}
          onPointerUp={editing ? (event) => {
            event.stopPropagation();
            const drag = submitDrag.current;
            const parent = formRef.current;
            if (!drag || !parent || drag.pointerId !== event.pointerId) return;
            const scaleX = parent.getBoundingClientRect().width / (parent.offsetWidth || 1);
            const scaleY = parent.getBoundingClientRect().height / (parent.offsetHeight || 1);
            const width = component.submitBounds?.width ?? 108;
            const height = component.submitBounds?.height ?? 40;
            const x = Math.max(0, Math.min(parent.clientWidth - width, drag.x + (event.clientX - drag.startX) / scaleX));
            const y = Math.max(0, Math.min(parent.clientHeight - height, drag.y + (event.clientY - drag.startY) / scaleY));
            submitDrag.current = null;
            editorContext?.updateComponent?.({ ...component, submitBounds: { x: Math.round(x), y: Math.round(y), width, height } });
          } : undefined}
          onPointerMove={editing ? (event) => {
            const drag = submitDrag.current;
            const parent = formRef.current;
            if (!drag || !parent || drag.pointerId !== event.pointerId) return;
            const scaleX = parent.getBoundingClientRect().width / (parent.offsetWidth || 1);
            const scaleY = parent.getBoundingClientRect().height / (parent.offsetHeight || 1);
            const width = component.submitBounds?.width ?? 108;
            const height = component.submitBounds?.height ?? 40;
            const x = Math.max(0, Math.min(parent.clientWidth - width, drag.x + (event.clientX - drag.startX) / scaleX));
            const y = Math.max(0, Math.min(parent.clientHeight - height, drag.y + (event.clientY - drag.startY) / scaleY));
            event.currentTarget.style.left = `${x}px`;
            event.currentTarget.style.top = `${y}px`;
          } : undefined}
        >
          {submitting ? "Please wait…" : submitLabel}
        </button>
      </div>
    </form>
  );
}

function fileAccept(
  component: FieldComponent
): string | undefined {
  if (component.type === "fileUpload") {
    if (component.accept) return component.accept;

    switch (component.kind) {
      case "image":
        return "image/*";
      case "video":
        return "video/*";
      case "audio":
        return "audio/*";
      case "avatar":
        return "image/*";
      case "document":
        return ".pdf,.doc,.docx,.txt,.xls,.xlsx,.ppt,.pptx";
      default:
        return undefined;
    }
  }

  if (component.type === "input") {
    return component.accept;
  }

  return undefined;
}

function canChooseFiles(
  component: FieldComponent
): boolean {
  return (
    component.type === "fileUpload" ||
    (component.type === "input" &&
      component.inputType === "file")
  );
}

function allowsMultiple(
  component: FieldComponent
): boolean {
  if (component.type === "fileUpload") {
    return component.multiple || (validationOf(component).maxFiles ?? 1) > 1;
  }

  if (component.type === "input") {
    return Boolean(component.multiple);
  }

  return false;
}

/*
 * One run-time field control. Used for every input type in
 * preview, exported apps and the editor preview canvas.
 */
export function FieldControl({
  component,
  editing: editingProp
}: {
  component: FieldComponent;
  editing?: boolean;
}) {
  const runtime = useRuntime();
  const form = useContext(FormContext);
  const editing = editingProp ?? form?.editing ?? false;

  const name = fieldNameOf(component);
  const validation = validationOf(component);
  const kind = inputKind(component);

  const [localValue, setLocalValue] = useState<unknown>(
    () => defaultFieldValue(component)
  );
  const [localError, setLocalError] = useState("");
  const [touched, setTouched] = useState(false);
  const [reveal, setReveal] = useState(false);
  const [tagDraft, setTagDraft] = useState("");

  const value = form ? form.values[name] : localValue;
  const error = form
    ? form.errors[name] ?? ""
    : touched
      ? localError
      : "";

  const required =
    validation.required ??
    ("required" in component ? component.required : false);

  const text = (input: string) =>
    runtime ? runtime.interpolate(input) : input;

  const showError = Boolean(error) && !editing;
  const errorColor = validation.errorColor ?? "#dc2626";
  const errorBorder = validation.errorBorderColor ?? "#ef4444";
  const focusColor = validation.focusBorderColor ?? "#4f46e5";
  const successColor = validation.successColor ?? "#16a34a";

  function change(next: unknown) {
    if (form) {
      form.setValue(name, next);
    } else {
      setLocalValue(next);

      const bindVariable = (
        component as { bindVariable?: string }
      ).bindVariable;

      if (runtime && bindVariable) {
        runtime.setVariable(bindVariable, next);
      }

      if (
        touched &&
        !editing &&
        (validation.validateOn ?? "blur") === "change"
      ) {
        setLocalError(
          validateFieldValue(component, next, {}) ?? ""
        );
      }
    }
  }

  function handleBlur() {
    setTouched(true);

    if (form) {
      form.blur(name);
      return;
    }

    if (editing) return;

    if ((validation.validateOn ?? "blur") === "blur") {
      setLocalError(
        validateFieldValue(component, value, {}) ?? ""
      );
    }
  }

  const fieldStyle: CSSProperties = {
    borderColor: showError ? errorBorder : undefined,
    ["--zyntax-focus" as string]: focusColor
  };

  const errorNode = showError ? (
    <p
      role="alert"
      className="mt-1 flex items-center gap-1 text-xs"
      style={{
        color: errorColor,
        fontSize: validation.errorFontSize ?? 12
      }}
    >
      {validation.showErrorIcon !== false ? (
        <span aria-hidden>⚠</span>
      ) : null}
      {error}
    </p>
  ) : touched &&
    !editing &&
    !error &&
    validation.showSuccessIcon &&
    !(
      value === "" ||
      value === null ||
      value === undefined ||
      (Array.isArray(value) && value.length === 0)
    ) ? (
    <p
      className="mt-1 flex items-center gap-1 text-xs"
      style={{ color: successColor }}
    >
      <span aria-hidden>✓</span> Looks good
    </p>
  ) : null;

  function wrap(
    label: string | null,
    control: ReactNode,
    options: { inline?: boolean; noLabel?: boolean } = {}
  ) {
    if (options.noLabel || label === null) return control;

    if (options.inline) {
      return (
        <div>
          {control}
          {errorNode}
        </div>
      );
    }

    return (
      <label className="block text-sm font-medium">
        <span className="flex items-center gap-1">
          {text(label)}
          {required && (
            <span className="text-red-500" aria-hidden>
              *
            </span>
          )}
        </span>
        {control}
        {errorNode}
      </label>
    );
  }

  const commonInput = {
    name,
    disabled: editing,
    readOnly: editing,
    "data-field-name": name,
    "aria-invalid": showError || undefined,
    "aria-required": required || undefined
  };

  const commonSelect = {
    name,
    disabled: editing,
    "data-field-name": name,
    "aria-invalid": showError || undefined,
    "aria-required": required || undefined
  };

  if (component.type === "textarea") {
    return wrap(
      component.label,
      <textarea
        {...commonInput}
        className="field zyntax-field mt-1"
        style={fieldStyle}
        rows={component.rows}
        placeholder={text(component.placeholder)}
        value={String(value ?? "")}
        onChange={(event) => change(event.target.value)}
        onBlur={handleBlur}
      />
    );
  }

  if (component.type === "checkbox") {
    return (
      <div>
        <label className="inline-flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name={name}
            data-field-name={name}
            className="zyntax-check"
            checked={Boolean(value)}
            disabled={editing}
            onChange={(event) => change(event.target.checked)}
            onBlur={handleBlur}
            aria-invalid={showError || undefined}
          />
          {text(component.label)}
        </label>
        {errorNode}
      </div>
    );
  }

  if (component.type === "toggle") {
    return (
      <div>
        <label className="inline-flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            role="switch"
            name={name}
            data-field-name={name}
            className="zyntax-switch"
            checked={Boolean(value)}
            disabled={editing}
            onChange={(event) => change(event.target.checked)}
            onBlur={handleBlur}
          />
          {text(component.label)}
        </label>
        {errorNode}
      </div>
    );
  }

  if (component.type === "dropdown") {
    const multiple = Boolean(component.multiple);

    return wrap(
      component.label,
      <select
        {...commonSelect}
        className="field zyntax-field mt-1"
        style={fieldStyle}
        multiple={multiple}
        value={
          multiple
            ? Array.isArray(value)
              ? value.map(String)
              : []
            : String(value ?? "")
        }
        onChange={(event) =>
          change(
            multiple
              ? Array.from(
                  event.target.selectedOptions
                ).map((option) => option.value)
              : event.target.value
          )
        }
        onBlur={handleBlur}
      >
        {!multiple && (
          <option value="">Select an option</option>
        )}
        {component.options.map((option, index) => (
          <option key={index} value={option}>
            {text(option)}
          </option>
        ))}
      </select>
    );
  }

  if (component.type === "multiSelect") {
    const selected = Array.isArray(value)
      ? value.map(String)
      : [];

    return wrap(
      component.label,
      <select
        {...commonSelect}
        className="field zyntax-field mt-1"
        style={fieldStyle}
        multiple
        value={selected}
        onChange={(event) =>
          change(
            Array.from(event.target.selectedOptions).map(
              (option) => option.value
            )
          )
        }
        onBlur={handleBlur}
      >
        {component.options.map((option, index) => (
          <option key={index} value={option}>
            {text(option)}
          </option>
        ))}
      </select>
    );
  }

  if (component.type === "radio") {
    const options = component.options;
    const direction =
      component.direction === "row" ? "flex-row flex-wrap" : "flex-col";

    return wrap(
      component.label,
      <div
        role="radiogroup"
        aria-label={text(component.label)}
        className={`mt-1 flex gap-2 ${direction}`}
      >
        {options.map((option, index) => (
          <label
            key={index}
            className="inline-flex items-center gap-2 text-sm font-normal"
          >
            <input
              type="radio"
              name={`${component.key}-${name}`}
              data-field-name={name}
              value={option}
              checked={String(value) === option}
              disabled={editing}
              required={
                index === 0 && required ? true : undefined
              }
              onChange={() => change(option)}
              onBlur={handleBlur}
            />
            {text(option)}
          </label>
        ))}
      </div>
    );
  }

  if (component.type === "checkboxGroup") {
    const selected = Array.isArray(value)
      ? value.map(String)
      : [];
    const direction =
      component.direction === "row" ? "flex-row flex-wrap" : "flex-col";

    return wrap(
      component.label,
      <div
        role="group"
        aria-label={text(component.label)}
        className={`mt-1 flex gap-2 ${direction}`}
      >
        {component.options.map((option, index) => (
          <label
            key={index}
            className="inline-flex items-center gap-2 text-sm font-normal"
          >
            <input
              type="checkbox"
              name={`${component.key}-${name}`}
              data-field-name={name}
              value={option}
              checked={selected.includes(option)}
              disabled={editing}
              onChange={(event) =>
                change(
                  event.target.checked
                    ? [...selected, option]
                    : selected.filter(
                        (item) => item !== option
                      )
                )
              }
              onBlur={handleBlur}
            />
            {text(option)}
          </label>
        ))}
      </div>
    );
  }

  if (component.type === "rating") {
    const current = Number(value ?? 0);

    return wrap(
      component.label,
      <div
        role="radiogroup"
        aria-label={text(component.label)}
        className="mt-1 flex items-center gap-1"
      >
        {Array.from(
          { length: component.max },
          (_, index) => index + 1
        ).map((rating) => (
          <button
            key={rating}
            type="button"
            data-field-name={name}
            aria-label={`Rate ${rating}`}
            aria-pressed={current >= rating}
            disabled={editing}
            className="leading-none"
            style={{
              color:
                current >= rating
                  ? "#f59e0b"
                  : "#cbd5e1"
            }}
            onClick={() => change(rating)}
          >
            <Star
              size={24}
              fill={
                current >= rating
                  ? "currentColor"
                  : "none"
              }
            />
          </button>
        ))}
        {current > 0 && (
          <span className="ml-1 text-xs text-slate-500">
            {current} / {component.max}
          </span>
        )}
      </div>
    );
  }

  if (component.type === "tags") {
    const tags = Array.isArray(value)
      ? value.map(String)
      : [];

    function addTag() {
      const next = tagDraft.trim();

      if (!next) return;

      if (!tags.includes(next)) change([...tags, next]);

      setTagDraft("");
    }

    return wrap(
      component.label,
      <div
        className="field zyntax-field mt-1 flex min-h-10 flex-wrap items-center gap-1.5"
        style={fieldStyle}
      >
        {tags.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-700"
          >
            {tag}
            {!editing && (
              <button
                type="button"
                aria-label={`Remove ${tag}`}
                onClick={() =>
                  change(
                    tags.filter((item) => item !== tag)
                  )
                }
              >
                <X size={12} />
              </button>
            )}
          </span>
        ))}

        <input
          {...commonInput}
          readOnly={false}
          className="min-w-24 flex-1 border-0 bg-transparent p-0 text-sm outline-none"
          placeholder={text(component.placeholder)}
          value={tagDraft}
          onChange={(event) => setTagDraft(event.target.value)}
          onKeyDown={(event) => {
            if (
              event.key === "Enter" ||
              event.key === ","
            ) {
              event.preventDefault();
              addTag();
            } else if (
              event.key === "Backspace" &&
              tagDraft === "" &&
              tags.length > 0
            ) {
              change(tags.slice(0, -1));
            }
          }}
          onBlur={() => {
            addTag();
            handleBlur();
          }}
        />
      </div>
    );
  }

  if (component.type === "autocomplete") {
    const listId = `${component.key}-options`;

    return wrap(
      component.label,
      <>
        <input
          {...commonInput}
          type="text"
          list={listId}
          className="field zyntax-field mt-1"
          style={fieldStyle}
          placeholder={text(component.placeholder)}
          value={String(value ?? "")}
          onChange={(event) => change(event.target.value)}
          onBlur={handleBlur}
        />

        <datalist id={listId}>
          {component.options.map((option, index) => (
            <option key={index} value={option} />
          ))}
        </datalist>
      </>
    );
  }

  if (component.type === "otp" || kind === "otp") {
    const length =
      component.type === "otp"
        ? component.length
        : validation.otpLength ?? 6;
    const code = String(value ?? "");

    return wrap(
      component.type === "otp"
        ? component.label
        : component.type === "input"
          ? component.label
          : "",
      <div
        className="mt-1 flex gap-2"
        role="group"
        aria-label="Verification code"
      >
        {Array.from({ length }, (_, index) => (
          <input
            key={index}
            type="text"
            inputMode="numeric"
            autoComplete={index === 0 ? "one-time-code" : "off"}
            maxLength={1}
            data-field-name={
              index === 0 ? name : `${name}-${index}`
            }
            aria-label={`Digit ${index + 1}`}
            disabled={editing}
            className="zyntax-field h-11 w-10 rounded-lg border border-slate-300 text-center text-lg font-semibold"
            style={fieldStyle}
            value={code[index] ?? ""}
            onChange={(event) => {
              const digit = event.target.value
                .replace(/\D/g, "")
                .slice(-1);
              const chars = Array.from(
                { length },
                (_, position) =>
                  code[position] ?? ""
              );
              chars[index] = digit;
              change(chars.join("").slice(0, length));

              if (digit) {
                const parent =
                  event.currentTarget.parentElement;

                const nextInput =
                  parent?.querySelectorAll("input")[
                    index + 1
                  ] as HTMLInputElement | undefined;

                nextInput?.focus();
              }
            }}
            onBlur={handleBlur}
            onPaste={(event) => {
              const pasted = event.clipboardData
                .getData("text")
                .replace(/\D/g, "")
                .slice(0, length);

              if (pasted) {
                event.preventDefault();
                change(pasted);
              }
            }}
          />
        ))}
      </div>
    );
  }

  if (component.type === "fileUpload" || canChooseFiles(component)) {
    const files = Array.isArray(value)
      ? (value as File[])
      : [];

    return wrap(
      component.type === "fileUpload"
        ? component.label
        : component.type === "input"
          ? component.label
          : "",
      <div
        className="zyntax-field mt-1 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3 text-sm"
        style={fieldStyle}
      >
        <input
          type="file"
          name={name}
          data-field-name={name}
          disabled={editing}
          accept={fileAccept(component)}
          multiple={allowsMultiple(component)}
          className="block w-full text-xs"
          onChange={(event) =>
            change(
              Array.from(event.target.files ?? [])
            )
          }
          onBlur={handleBlur}
        />

        {files.length > 0 && (
          <ul className="mt-2 space-y-1 text-xs text-slate-600">
            {files.map((file, index) => (
              <li key={index}>{file.name}</li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  if (component.type === "dateRange") {
    const range = (value ?? {}) as {
      start?: string;
      end?: string;
    };

    return wrap(
      component.label,
      <div className="mt-1 flex gap-2">
        <input
          type="date"
          data-field-name={name}
          aria-label={`${text(component.label)} start`}
          disabled={editing}
          min={validation.minDate}
          max={validation.maxDate}
          className="field zyntax-field"
          style={fieldStyle}
          value={range.start ?? ""}
          onChange={(event) =>
            change({ ...range, start: event.target.value })
          }
          onBlur={handleBlur}
        />

        <input
          type="date"
          aria-label={`${text(component.label)} end`}
          disabled={editing}
          min={validation.minDate}
          max={validation.maxDate}
          className="field zyntax-field"
          style={fieldStyle}
          value={range.end ?? ""}
          onChange={(event) =>
            change({ ...range, end: event.target.value })
          }
          onBlur={handleBlur}
        />
      </div>
    );
  }

  // input component (and fallback)
  if (component.type !== "input") return null;

  if (kind === "hidden") {
    return (
      <input
        type="hidden"
        name={name}
        value={String(value ?? "")}
      />
    );
  }

  if (kind === "radio") {
    const options = component.options ?? [
      "Option 1",
      "Option 2",
      "Option 3"
    ];

    return wrap(
      component.label,
      <div className="mt-1 flex flex-wrap gap-3">
        {options.map((option, index) => (
          <label
            key={index}
            className="inline-flex items-center gap-2 text-sm font-normal"
          >
            <input
              type="radio"
              name={`${component.key}-${name}`}
              data-field-name={name}
              value={option}
              checked={String(value) === option}
              disabled={editing}
              onChange={() => change(option)}
              onBlur={handleBlur}
            />
            {text(option)}
          </label>
        ))}
      </div>
    );
  }

  if (kind === "checkboxGroup") {
    const options = component.options ?? [
      "Option 1",
      "Option 2"
    ];
    const selected = Array.isArray(value)
      ? value.map(String)
      : [];

    return wrap(
      component.label,
      <div className="mt-1 flex flex-col gap-1.5">
        {options.map((option, index) => (
          <label
            key={index}
            className="inline-flex items-center gap-2 text-sm font-normal"
          >
            <input
              type="checkbox"
              name={`${component.key}-${name}`}
              data-field-name={name}
              value={option}
              checked={selected.includes(option)}
              disabled={editing}
              onChange={(event) =>
                change(
                  event.target.checked
                    ? [...selected, option]
                    : selected.filter(
                        (item) => item !== option
                      )
                )
              }
              onBlur={handleBlur}
            />
            {text(option)}
          </label>
        ))}
      </div>
    );
  }

  if (kind === "toggle") {
    return (
      <div>
        <label className="inline-flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            role="switch"
            name={name}
            data-field-name={name}
            className="zyntax-switch"
            checked={Boolean(value)}
            disabled={editing}
            onChange={(event) => change(event.target.checked)}
            onBlur={handleBlur}
          />
          {text(component.label)}
        </label>
        {errorNode}
      </div>
    );
  }

  if (kind === "rating") {
    const max = 5;
    const current = Number(value ?? 0);

    return wrap(
      component.label,
      <div className="mt-1 flex items-center gap-1">
        {Array.from({ length: max }, (_, index) => index + 1).map(
          (rating) => (
            <button
              key={rating}
              type="button"
              aria-label={`Rate ${rating}`}
              disabled={editing}
              style={{
                color:
                  current >= rating
                    ? "#f59e0b"
                    : "#cbd5e1"
              }}
              onClick={() => change(rating)}
            >
              <Star
                size={24}
                fill={
                  current >= rating
                    ? "currentColor"
                    : "none"
                }
              />
            </button>
          )
        )}
      </div>
    );
  }

  if (kind === "multiSelect") {
    const options = component.options ?? [
      "Option 1",
      "Option 2"
    ];
    const selected = Array.isArray(value)
      ? value.map(String)
      : [];

    return wrap(
      component.label,
      <select
        {...commonSelect}
        className="field zyntax-field mt-1"
        style={fieldStyle}
        multiple
        value={selected}
        onChange={(event) =>
          change(
            Array.from(event.target.selectedOptions).map(
              (option) => option.value
            )
          )
        }
        onBlur={handleBlur}
      >
        {options.map((option, index) => (
          <option key={index} value={option}>
            {text(option)}
          </option>
        ))}
      </select>
    );
  }

  if (kind === "autocomplete") {
    const options = component.options ?? [];
    const listId = `${component.key}-options`;

    return wrap(
      component.label,
      <>
        <input
          {...commonInput}
          type="text"
          list={listId}
          className="field zyntax-field mt-1"
          style={fieldStyle}
          placeholder={text(component.placeholder)}
          value={String(value ?? "")}
          onChange={(event) => change(event.target.value)}
          onBlur={handleBlur}
        />

        <datalist id={listId}>
          {options.map((option, index) => (
            <option key={index} value={option} />
          ))}
        </datalist>
      </>
    );
  }

  if (kind === "tags") {
    const tags = Array.isArray(value)
      ? value.map(String)
      : [];

    function addTag() {
      const next = tagDraft.trim();

      if (!next) return;

      if (!tags.includes(next)) change([...tags, next]);

      setTagDraft("");
    }

    return wrap(
      component.label,
      <div
        className="field zyntax-field mt-1 flex min-h-10 flex-wrap items-center gap-1.5"
        style={fieldStyle}
      >
        {tags.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-700"
          >
            {tag}
            {!editing && (
              <button
                type="button"
                aria-label={`Remove ${tag}`}
                onClick={() =>
                  change(
                    tags.filter((item) => item !== tag)
                  )
                }
              >
                <X size={12} />
              </button>
            )}
          </span>
        ))}

        <input
          {...commonInput}
          readOnly={false}
          className="min-w-24 flex-1 border-0 bg-transparent p-0 text-sm outline-none"
          placeholder={text(component.placeholder)}
          value={tagDraft}
          onChange={(event) => setTagDraft(event.target.value)}
          onKeyDown={(event) => {
            if (
              event.key === "Enter" ||
              event.key === ","
            ) {
              event.preventDefault();
              addTag();
            }
          }}
          onBlur={() => {
            addTag();
            handleBlur();
          }}
        />
      </div>
    );
  }

  if (kind === "dateRange") {
    const range = (value ?? {}) as {
      start?: string;
      end?: string;
    };

    return wrap(
      component.label,
      <div className="mt-1 flex gap-2">
        <input
          type="date"
          data-field-name={name}
          aria-label={`${text(component.label)} start`}
          disabled={editing}
          className="field zyntax-field"
          style={fieldStyle}
          value={range.start ?? ""}
          onChange={(event) =>
            change({ ...range, start: event.target.value })
          }
          onBlur={handleBlur}
        />

        <input
          type="date"
          aria-label={`${text(component.label)} end`}
          disabled={editing}
          className="field zyntax-field"
          style={fieldStyle}
          value={range.end ?? ""}
          onChange={(event) =>
            change({ ...range, end: event.target.value })
          }
          onBlur={handleBlur}
        />
      </div>
    );
  }

  if (kind === "password") {
    const showToggle = component.showPasswordToggle !== false;
    const requirementList = passwordRequirements(
      String(value ?? ""),
      validation
    );
    const showChecklist =
      requirementList.length > 0 &&
      (component.showRequirements !== false ||
        component.showStrength !== false);
    const metCount = requirementList.filter(
      (item) => item.met
    ).length;

    return wrap(
      component.label,
      <>
        <div className="relative mt-1">
          <input
            {...commonInput}
            readOnly={editing}
            type={reveal ? "text" : "password"}
            autoComplete="current-password"
            className="field zyntax-field pr-10"
            style={fieldStyle}
            placeholder={text(component.placeholder)}
            value={String(value ?? "")}
            onChange={(event) => change(event.target.value)}
            onBlur={handleBlur}
          />

          {showToggle && !editing && (
            <button
              type="button"
              aria-label={
                reveal ? "Hide password" : "Show password"
              }
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              onClick={() => setReveal((current) => !current)}
            >
              {reveal ? (
                <EyeOff size={16} />
              ) : (
                <Eye size={16} />
              )}
            </button>
          )}
        </div>

        {!editing && component.showStrength && (
          <div className="mt-1 h-1 w-full overflow-hidden rounded bg-slate-200">
            <div
              className="h-full rounded transition-all"
              style={{
                width: `${
                  requirementList.length > 0
                    ? (metCount / requirementList.length) * 100
                    : String(value ?? "").length >= 8
                      ? 100
                      : (String(value ?? "").length / 8) * 100
                }%`,
                background:
                  metCount === requirementList.length &&
                  requirementList.length > 0
                    ? successColor
                    : "#f59e0b"
              }}
            />
          </div>
        )}

        {!editing && showChecklist && (
          <ul className="mt-1 space-y-0.5 text-xs">
            {requirementList.map((item) => (
              <li
                key={item.label}
                className="flex items-center gap-1"
                style={{
                  color: item.met ? successColor : "#64748b"
                }}
              >
                <span aria-hidden>
                  {item.met ? "✓" : "✗"}
                </span>
                {item.label}
              </li>
            ))}
          </ul>
        )}
      </>
    );
  }

  if (kind === "range") {
    const numeric = Number(value ?? 0);

    return wrap(
      component.label,
      <div className="mt-1 flex items-center gap-3">
        <input
          {...commonInput}
          readOnly={undefined}
          type="range"
          className="zyntax-field flex-1"
          min={validation.min ?? 0}
          max={validation.max ?? 100}
          step={validation.step ?? 1}
          value={numeric}
          onChange={(event) =>
            change(Number(event.target.value))
          }
          onBlur={handleBlur}
        />

        <span className="min-w-10 text-right text-sm font-medium">
          {numeric}
        </span>
      </div>
    );
  }

  if (kind === "color") {
    return wrap(
      component.label,
      <input
        {...commonInput}
        readOnly={undefined}
        type="color"
        className="mt-1 h-10 w-full rounded-lg border"
        value={String(value || "#4f46e5")}
        onChange={(event) => change(event.target.value)}
        onBlur={handleBlur}
      />
    );
  }

  const htmlTypes = [
    "text",
    "email",
    "tel",
    "search",
    "url",
    "date",
    "time",
    "datetime-local",
    "month",
    "week"
  ];

  const htmlType = htmlTypes.includes(kind)
    ? kind
    : kind === "number" || kind === "currency"
      ? "number"
      : "text";

  return wrap(
    component.label,
    <input
      {...commonInput}
      readOnly={editing}
      type={htmlType}
      inputMode={
        kind === "currency"
          ? "decimal"
          : kind === "tel"
            ? "tel"
            : undefined
      }
      autoComplete={
        kind === "email"
          ? "email"
          : kind === "tel"
            ? "tel"
            : kind === "password"
              ? "current-password"
              : undefined
      }
      className="field zyntax-field mt-1"
      style={fieldStyle}
      min={
        kind === "number" || kind === "currency"
          ? validation.min
          : kind === "date"
            ? validation.minDate
            : undefined
      }
      max={
        kind === "number" || kind === "currency"
          ? validation.max
          : kind === "date"
            ? validation.maxDate
            : undefined
      }
      step={
        kind === "currency"
          ? validation.step ?? 0.01
          : kind === "number"
            ? validation.step ?? (validation.integer ? 1 : "any")
            : undefined
      }
      placeholder={text(component.placeholder)}
      value={String(value ?? "")}
      onChange={(event) => {
        const raw = event.target.value;

        if (
          kind === "number" ||
          kind === "currency"
        ) {
          change(raw === "" ? "" : Number(raw));
        } else {
          change(raw);
        }
      }}
      onBlur={handleBlur}
      onKeyDown={(event) => {
        if (
          kind === "number" ||
          kind === "currency"
        ) {
          const numeric = Number(value);

          if (numeric > 0 || numeric < 0) {
            const step =
              event.key === "ArrowUp"
                ? 1
                : event.key === "ArrowDown"
                  ? -1
                  : 0;

            if (
              step !== 0 &&
              (validation.max === undefined ||
                numeric + step <= validation.max) &&
              (validation.min === undefined ||
                numeric + step >= validation.min)
            ) {
              // Native number inputs already step.
            }
          }
        }
      }}
    />
  );
}

type LinkComponent = Extract<
  ComponentDefinition,
  { type: "link" }
>;

export function LinkControl({
  component,
  editing,
  text,
  binding
}: {
  component: LinkComponent;
  editing: boolean;
  text: (value: string) => string;
  binding: (property: string) => unknown;
}) {
  const runtime = useRuntime();

  const boundHref = binding("href");
  const linkType = component.linkType ?? "internal";
  const rawHref =
    boundHref !== undefined && boundHref !== null
      ? String(boundHref)
      : component.href;

  const href = text(rawHref);

  let computed = href;

  if (linkType === "email" && !href.startsWith("mailto:")) {
    computed = `mailto:${href}`;
  } else if (linkType === "phone" && !href.startsWith("tel:")) {
    computed = `tel:${href.replace(/\s/g, "")}`;
  } else if (linkType === "section") {
    computed = href.startsWith("#") ? href : `#${href}`;
  }

  const safe =
    linkType === "internal" ||
    linkType === "dynamic" ||
    linkType === "section" ||
    linkType === "download" ||
    isValidExternalUrl(computed);

  const underlineClass =
    component.underline === "always"
      ? "underline"
      : component.underline === "none"
        ? ""
        : "hover:underline";

  if (!safe) {
    return (
      <span className={`text-indigo-600 ${underlineClass}`}>
        {text(component.label)}
      </span>
    );
  }

  const opensNewTab =
    component.newTab || linkType === "external";

  return (
    <a
      href={computed}
      target={opensNewTab ? "_blank" : undefined}
      rel={
        opensNewTab ? "noopener noreferrer" : undefined
      }
      download={
        linkType === "download"
          ? component.label || true
          : undefined
      }
      className={`text-indigo-600 ${underlineClass}`}
      onClick={(event) => {
        if (editing) {
          event.preventDefault();
          return;
        }

        if (
          (linkType === "internal" ||
            linkType === "dynamic") &&
          runtime &&
          !opensNewTab
        ) {
          event.preventDefault();
          runtime.navigate(href);
        }
      }}
      onDoubleClick={(event) => {
        if (editing) event.stopPropagation();
      }}
    >
      {text(component.label)}
    </a>
  );
}
