import type { ReactNode } from "react";

import type {
  ComponentDefinition,
  ComponentType,
  Workflow
} from "./model";

import { valueToString } from "./data";
import { extraComponents } from "./extra-components";
import {
  FieldControl,
  FormControl,
  LinkControl
} from "./runtime-ui";

export interface RenderContext {
  editing: boolean;
  text: (value: string) => string;
  run: (workflow: Workflow) => void;

  // Runtime helpers supplied by the Renderer.
  components?: ComponentDefinition[];
  binding?: (
    component: ComponentDefinition,
    property: string
  ) => unknown;
  updateComponent?: (component: ComponentDefinition) => void;
  selectedKeys?: string[];
  selectComponent?: (key: string) => void;
}

export function boundValue(
  component: ComponentDefinition,
  context: RenderContext,
  property: string
): unknown {
  return context.binding?.(component, property);
}

export function boundText(
  component: ComponentDefinition,
  context: RenderContext,
  property: string,
  fallback: string
): string {
  const bound = context.binding?.(component, property);

  if (bound !== undefined && bound !== null) {
    return valueToString(bound);
  }

  return context.text(fallback);
}

type ComponentOf<T extends ComponentType> = Extract<
  ComponentDefinition,
  { type: T }
>;

export interface RegistryEntry<T extends ComponentType> {
  label: string;
  acceptsChildren: boolean;
  create: (
    key: string,
    id: string,
    parent: string | null
  ) => ComponentOf<T>;

  render: (
    component: ComponentOf<T>,
    context: RenderContext,
    children: ReactNode
  ) => ReactNode;
}

export type Registry = {
  [T in ComponentType]: RegistryEntry<T>;
};

function base(
  key: string,
  id: string,
  parent: string | null
) {
  return {
    key,
    id,
    parent,
    visible: true,
    margin: 0,
    padding: 0
  };
}

export const registry: Registry = {
  ...extraComponents,

  container: {
    label: "Container",
    acceptsChildren: true,

    create: (key, id, parent) => ({
      ...base(key, id, parent),
      type: "container",
      padding: 16,
      direction: "column",
      gap: 12
    }),

    render: (component, context, children) => (
      <div
        className={
          context.editing
            ? "min-h-16 rounded-lg border border-dashed border-slate-300"
            : ""
        }
        style={{
          position: "relative",
          display: "flex",
          flexDirection: component.direction,
          gap: component.gap,
          flexWrap: "wrap",
          minWidth: 0
        }}
      >
        {children}
      </div>
    )
  },

  heading: {
    label: "Heading",
    acceptsChildren: false,

    create: (key, id, parent) => ({
      ...base(key, id, parent),
      type: "heading",
      content: "New heading",
      size: 32
    }),

    render: (component, context) => (
      <h2
        className="break-words font-bold tracking-tight text-slate-900"
        style={{ fontSize: component.size }}
      >
        {boundText(component, context, "content", component.content)}
      </h2>
    )
  },

  text: {
    label: "Text",
    acceptsChildren: false,

    create: (key, id, parent) => ({
      ...base(key, id, parent),
      type: "text",
      content: "Add your text here.",
      size: 16
    }),

    render: (component, context) => (
      <p
        className="whitespace-pre-wrap break-words text-slate-700"
        style={{ fontSize: component.size }}
      >
        {boundText(component, context, "content", component.content)}
      </p>
    )
  },

  button: {
    label: "Button",
    acceptsChildren: false,

    create: (key, id, parent) => ({
      ...base(key, id, parent),
      type: "button",
      label: "Button",
      disabled: false,
      onClick: []
    }),

    render: (component, context) => (
      <button
        type="button"
        className="btn-primary"
        disabled={
          component.disabled ||
          Boolean(boundValue(component, context, "disabled"))
        }
        onClick={() => {
          if (!context.editing && !component.disabled) {
            context.run(component.onClick);
          }
        }}
      >
        {boundText(component, context, "label", component.label)}
      </button>
    )
  },

  input: {
    label: "Text input",
    acceptsChildren: false,

    create: (key, id, parent) => ({
      ...base(key, id, parent),
      type: "input",
      label: "Text input",
      placeholder: "Enter a value",
      required: false,
      showPasswordToggle: undefined
    }),

    render: (component, context) => (
      <FieldControl
        component={component}
        editing={context.editing}
      />
    )
  },

  link: {
    label: "Link",
    acceptsChildren: false,

    create: (key, id, parent) => ({
      ...base(key, id, parent),
      type: "link",
      label: "Link text",
      href: "/",
      linkType: "internal",
      newTab: false,
      underline: "hover"
    }),

    render: (component, context) => (
      <LinkControl
        component={component}
        editing={context.editing}
        text={(value) =>
          boundText(component, context, "label", value)
        }
        binding={(property) =>
          boundValue(component, context, property)
        }
      />
    )
  },

  form: {
    label: "Form",
    acceptsChildren: true,

    create: (key, id, parent) => ({
      ...base(key, id, parent),
      type: "form",
      padding: 16,
      direction: "column",
      gap: 12,
      submitLabel: "Submit",
      onSubmit: [],
      formLayout: "vertical",
      align: "stretch",
      autoHeight: true,
      submitOnEnter: true,
      validateOn: "submit",
      showValidationErrors: true,
      requestFormat: "json",
      autoCollect: true
    }),

    render: (component, context, children) => (
      <FormControl
        component={component}
        allComponents={context.components ?? [component]}
        editing={context.editing}
        submitLabel={context.text(component.submitLabel)}
        editorContext={context}
      >
        {children}
      </FormControl>
    )
  }
};

export const componentTypes = Object.keys(
  registry
) as ComponentType[];

export function createComponent(
  type: ComponentType,
  components: ComponentDefinition[],
  parent: string | null
): ComponentDefinition {
  const existing = new Set(components.map((item) => item.id));

  let index = 1;

  while (existing.has(`${type}${index}`)) {
    index++;
  }

  return registry[type].create(
    crypto.randomUUID(),
    `${type}${index}`,
    parent
  );
}

export function renderRegistered(
  component: ComponentDefinition,
  context: RenderContext,
  children: ReactNode
): ReactNode {
  // Component definitions have already been discriminated by type.
  const entry = registry[component.type] as RegistryEntry<ComponentType>;

  return entry.render(component, context, children);
}
