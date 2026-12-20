import type {
  ComponentDefinition,
  ComponentType
} from "./model";

import { createComponent, registry } from "./registry";

export interface PaletteItem {
  id: string;
  type: ComponentType;
  label: string;
  keywords?: string;
  create?: (
    key: string,
    id: string,
    parent: string | null
  ) => ComponentDefinition;
}

export interface PaletteGroup {
  title: string;
  items: PaletteItem[];
}

function variant<T extends ComponentType>(
  type: T,
  overrides: Partial<
    Extract<ComponentDefinition, { type: T }>
  >
) {
  return (
    key: string,
    id: string,
    parent: string | null
  ): ComponentDefinition => ({
    ...(registry[type].create(key, id, parent) as Extract<
      ComponentDefinition,
      { type: T }
    >),
    ...overrides
  });
}

export const paletteGroups: PaletteGroup[] = [
  {
    title: "Basic",
    items: [
      { id: "container", type: "container", label: "Div", create: variant("container", { tag: "div" }) },
      { id: "section", type: "container", label: "Section", create: variant("container", { tag: "section" }) },
      { id: "header", type: "container", label: "Header", create: variant("container", { tag: "header" }) },
      { id: "footer", type: "container", label: "Footer", create: variant("container", { tag: "footer" }) },
      { id: "main", type: "container", label: "Main", create: variant("container", { tag: "main" }) },
      { id: "article", type: "container", label: "Article", create: variant("container", { tag: "article" }) },
      { id: "aside", type: "container", label: "Aside", create: variant("container", { tag: "aside" }) },
      { id: "navigation", type: "container", label: "Navigation", create: variant("container", { tag: "nav" }) },
      { id: "grid", type: "container", label: "Grid", create: variant("container", { layoutMode: "grid", tag: "div" }) },
      { id: "flex-row", type: "container", label: "Flex row", create: variant("container", { layoutMode: "row", direction: "row", tag: "div" }) },
      { id: "flex-column", type: "container", label: "Flex column", create: variant("container", { layoutMode: "column", direction: "column", tag: "div" }) },
      { id: "heading", type: "heading", label: "Heading" },
      { id: "text", type: "text", label: "Text" },
      {
        id: "link",
        type: "link",
        label: "Link",
        keywords: "anchor href navigation"
      },
      { id: "divider", type: "divider", label: "Divider" },
      { id: "spacer", type: "spacer", label: "Spacer" },
      { id: "button", type: "button", label: "Button" }
    ]
  },
  {
    title: "Forms",
    items: [
      { id: "form", type: "form", label: "Form" },
      { id: "input", type: "input", label: "Text input" },
      {
        id: "input-email",
        type: "input",
        label: "Email",
        keywords: "mail",
        create: variant("input", {
          label: "Email",
          placeholder: "Enter your email",
          inputType: "email",
          validation: { emailFormat: true }
        })
      },
      {
        id: "input-password",
        type: "input",
        label: "Password",
        keywords: "pass secret",
        create: variant("input", {
          label: "Password",
          placeholder: "Enter your password",
          inputType: "password",
          showPasswordToggle: true,
          showStrength: true,
          showRequirements: true,
          validation: { minLength: 8 }
        })
      },
      {
        id: "input-number",
        type: "input",
        label: "Number",
        create: variant("input", {
          label: "Number",
          placeholder: "Enter a number",
          inputType: "number"
        })
      },
      {
        id: "input-phone",
        type: "input",
        label: "Phone",
        keywords: "tel mobile",
        create: variant("input", {
          label: "Phone",
          placeholder: "+91 98765 43210",
          inputType: "tel",
          validation: { phoneFormat: true }
        })
      },
      {
        id: "input-search",
        type: "input",
        label: "Search",
        create: variant("input", {
          label: "Search",
          placeholder: "Search...",
          inputType: "search"
        })
      },
      {
        id: "input-url",
        type: "input",
        label: "URL",
        keywords: "website link",
        create: variant("input", {
          label: "URL",
          placeholder: "https://example.com",
          inputType: "url",
          validation: { urlFormat: true, httpsOnly: false }
        })
      },
      { id: "textarea", type: "textarea", label: "Textarea" }
    ]
  },
  {
    title: "Selection",
    items: [
      { id: "checkbox", type: "checkbox", label: "Checkbox" },
      {
        id: "checkbox-group",
        type: "checkboxGroup",
        label: "Checkbox group"
      },
      { id: "radio", type: "radio", label: "Radio group" },
      { id: "dropdown", type: "dropdown", label: "Dropdown" },
      {
        id: "multi-select",
        type: "multiSelect",
        label: "Multi-select"
      },
      { id: "toggle", type: "toggle", label: "Toggle switch" },
      { id: "rating", type: "rating", label: "Rating" },
      {
        id: "autocomplete",
        type: "autocomplete",
        label: "Autocomplete"
      },
      { id: "tags", type: "tags", label: "Tags input" }
    ]
  },
  {
    title: "Date & Time",
    items: [
      {
        id: "date",
        type: "input",
        label: "Date",
        create: variant("input", {
          label: "Date",
          placeholder: "",
          inputType: "date"
        })
      },
      {
        id: "time",
        type: "input",
        label: "Time",
        create: variant("input", {
          label: "Time",
          placeholder: "",
          inputType: "time"
        })
      },
      {
        id: "datetime",
        type: "input",
        label: "Date and time",
        create: variant("input", {
          label: "Date and time",
          placeholder: "",
          inputType: "datetime-local"
        })
      },
      {
        id: "month",
        type: "input",
        label: "Month",
        create: variant("input", {
          label: "Month",
          placeholder: "",
          inputType: "month"
        })
      },
      {
        id: "week",
        type: "input",
        label: "Week",
        create: variant("input", {
          label: "Week",
          placeholder: "",
          inputType: "week"
        })
      },
      {
        id: "date-range",
        type: "dateRange",
        label: "Date range"
      }
    ]
  },
  {
    title: "File Inputs",
    items: [
      { id: "file", type: "fileUpload", label: "File upload" },
      {
        id: "file-multiple",
        type: "fileUpload",
        label: "Multiple file upload",
        keywords: "files",
        create: variant("fileUpload", {
          label: "Upload files",
          multiple: true,
          validation: { maxFiles: 5 }
        })
      },
      {
        id: "image-upload",
        type: "fileUpload",
        label: "Image upload",
        keywords: "photo picture",
        create: variant("fileUpload", {
          label: "Upload image",
          kind: "image",
          accept: "image/*"
        })
      },
      {
        id: "video-upload",
        type: "fileUpload",
        label: "Video upload",
        keywords: "movie",
        create: variant("fileUpload", {
          label: "Upload video",
          kind: "video",
          accept: "video/*"
        })
      },
      {
        id: "audio-upload",
        type: "fileUpload",
        label: "Audio upload",
        keywords: "sound music",
        create: variant("fileUpload", {
          label: "Upload audio",
          kind: "audio",
          accept: "audio/*"
        })
      },
      {
        id: "document-upload",
        type: "fileUpload",
        label: "Document upload",
        keywords: "pdf resume",
        create: variant("fileUpload", {
          label: "Upload document",
          kind: "document",
          accept: ".pdf,.doc,.docx,.txt"
        })
      },
      {
        id: "avatar-upload",
        type: "fileUpload",
        label: "Profile picture upload",
        keywords: "avatar photo",
        create: variant("fileUpload", {
          label: "Upload profile picture",
          kind: "avatar",
          accept: "image/*"
        })
      },
      {
        id: "dropzone",
        type: "fileUpload",
        label: "Drag-and-drop upload",
        keywords: "drop files",
        create: variant("fileUpload", {
          label: "Drag and drop files here",
          multiple: true,
          validation: { maxFiles: 10 }
        })
      }
    ]
  },
  {
    title: "Media",
    items: [
      { id: "image", type: "image", label: "Image" },
      { id: "video", type: "video", label: "Video" },
      { id: "audio", type: "audio", label: "Audio" }
    ]
  },
  {
    title: "Data Display",
    items: [
      { id: "badge", type: "badge", label: "Badge" },
      { id: "progress", type: "progress", label: "Progress bar" }
    ]
  },
  {
    title: "Icons & Branding",
    items: [
      { id: "icon", type: "icon", label: "Icon" },
      { id: "avatar", type: "avatar", label: "Avatar" },
      { id: "logo", type: "logo", label: "Logo" }
    ]
  }
];

const paletteItems = new Map<string, PaletteItem>();

for (const group of paletteGroups) {
  for (const item of group.items) {
    paletteItems.set(item.id, item);
  }
}

export function getPaletteItem(
  id: string
): PaletteItem | undefined {
  return paletteItems.get(id);
}

function uniqueId(
  stem: string,
  components: ComponentDefinition[]
): string {
  const existing = new Set(
    components.map((item) => item.id)
  );

  let index = 1;

  while (existing.has(`${stem}${index}`)) index++;

  return `${stem}${index}`;
}

function idStem(item: PaletteItem): string {
  const parts = item.id.split("-");

  return parts
    .map((part, index) =>
      index === 0
        ? part
        : part.charAt(0).toUpperCase() + part.slice(1)
    )
    .join("")
    .replace(/[^A-Za-z0-9_]/g, "");
}

export function createPaletteComponent(
  itemId: string,
  components: ComponentDefinition[],
  parent: string | null
): ComponentDefinition | null {
  const item = paletteItems.get(itemId);

  if (!item) return null;

  if (!item.create) {
    return createComponent(item.type, components, parent);
  }

  const id = uniqueId(idStem(item), components);

  return item.create(crypto.randomUUID(), id, parent);
}

export function paletteItemLabel(itemId: string): string {
  return paletteItems.get(itemId)?.label ?? "Component";
}
