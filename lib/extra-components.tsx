import type { RenderContext, Registry } from "./registry";

import { valueToString } from "./data";
import { FieldControl } from "./runtime-ui";

import ZyntaxIcon from "./icons";

import {
  Image as ImageIcon,
  Video as VideoIcon,
  Music,
  CircleUserRound,
  Shapes
} from "lucide-react";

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

function assetUrl(asset: string) {
  return `/api/media/${asset}`;
}

function bound(
  component: unknown,
  context: RenderContext,
  property: string
): unknown {
  return context.binding?.(
    component as Parameters<
      NonNullable<RenderContext["binding"]>
    >[0],
    property
  );
}

function mediaSrc(
  component: {
    asset?: string | null;
    url?: string;
    source?: string;
    layout?: unknown;
  },
  context: RenderContext
): string | null {
  const dynamic = bound(component, context, "src");

  if (
    dynamic !== undefined &&
    dynamic !== null &&
    String(dynamic).trim()
  ) {
    return String(dynamic);
  }

  if (component.source === "url" || component.source === "dynamic") {
    const value = component.url?.trim();

    return value ? context.text(value) : null;
  }

  if (component.asset) return assetUrl(component.asset);

  if (component.url?.trim()) {
    return context.text(component.url);
  }

  return null;
}

function mediaHeight(
  component: { height: number; layout?: unknown },
  fit?: string
) {
  return {
    height: component.layout ? "100%" : component.height,
    objectFit: fit as
      | "cover"
      | "contain"
      | "fill"
      | undefined
  };
}

export function videoEmbedUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");

    if (host === "youtu.be") {
      const id = parsed.pathname.slice(1);

      if (/^[A-Za-z0-9_-]{6,20}$/.test(id)) {
        return `https://www.youtube.com/embed/${id}`;
      }
    }

    if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "youtube-nocookie.com"
    ) {
      const id =
        parsed.searchParams.get("v") ??
        (parsed.pathname.startsWith("/shorts/")
          ? parsed.pathname.split("/")[2]
          : parsed.pathname.startsWith("/embed/")
            ? parsed.pathname.split("/")[2]
            : null);

      if (id && /^[A-Za-z0-9_-]{6,20}$/.test(id)) {
        return `https://www.youtube.com/embed/${id}`;
      }
    }

    if (host === "vimeo.com" || host === "player.vimeo.com") {
      const match = parsed.pathname.match(/\/(\d{4,15})/);

      if (match) {
        return `https://player.vimeo.com/video/${match[1]}`;
      }
    }
  } catch {
    // Not an absolute URL.
  }

  return null;
}

function Placeholder({
  type
}: {
  type: "image" | "video" | "audio" | "logo";
}) {
  const Icon =
    type === "image"
      ? ImageIcon
      : type === "video"
        ? VideoIcon
        : type === "audio"
          ? Music
          : Shapes;

  return (
    <div className="flex min-h-32 flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-5 text-slate-400">
      <Icon size={36} />
      <span className="text-sm">
        Upload {type} in properties
      </span>
    </div>
  );
}

type ExtraTypes =
  | "image"
  | "logo"
  | "avatar"
  | "video"
  | "audio"
  | "icon"
  | "divider"
  | "spacer"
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
  | "dateRange"
  | "badge"
  | "progress";

export const extraComponents: Pick<
  Registry,
  ExtraTypes
> = {
  image: {
    label: "Image",

    acceptsChildren: false,

    create: (key, id, parent) => ({
      ...base(key, id, parent),
      type: "image",
      asset: null,
      alt: "Image",
      height: 240,
      fit: "cover",
      source: "upload",
      loading: "lazy"
    }),

    render: (component, context) => {
      const src = mediaSrc(component, context);

      if (!src) {
        return context.editing ? (
          <Placeholder type="image" />
        ) : null;
      }

      const image = (
        <img
          src={src}
          alt={context.text(component.alt)}
          loading={component.loading ?? "lazy"}
          draggable={false}
          className="block w-full"
          style={{
            ...mediaHeight(component, component.fit),
            objectPosition:
              component.objectPosition ?? "center"
          }}
          onError={(event) => {
            if (component.fallback) {
              const fallback = assetUrl(component.fallback);

              if (!event.currentTarget.src.endsWith(fallback)) {
                event.currentTarget.src = fallback;
              }
            }
          }}
        />
      );

      const boundHref = bound(component, context, "href");
      const href = component.clickable
        ? boundHref !== undefined && boundHref !== null
          ? String(boundHref)
          : component.url ?? ""
        : "";

      if (component.clickable && href) {
        return (
          <a
            href={context.text(href)}
            onClick={(event) => {
              if (context.editing) event.preventDefault();
            }}
          >
            {image}
          </a>
        );
      }

      return image;
    }
  },

  logo: {
    label: "Logo",

    acceptsChildren: false,

    create: (key, id, parent) => ({
      ...base(key, id, parent),
      type: "logo",
      asset: null,
      alt: "Company logo",
      height: 64,
      fit: "contain"
    }),

    render: (component, context) => {
      const src = mediaSrc(component, context);

      if (!src) {
        return context.editing ? (
          <Placeholder type="logo" />
        ) : null;
      }

      return (
        <img
          src={src}
          alt={context.text(component.alt)}
          draggable={false}
          style={{
            height: component.layout ? "100%" : component.height,
            maxWidth: "100%",
            objectFit: component.fit
          }}
        />
      );
    }
  },

  avatar: {
    label: "Avatar",

    acceptsChildren: false,

    create: (key, id, parent) => ({
      ...base(key, id, parent),
      type: "avatar",
      asset: null,
      alt: "Profile picture",
      size: 96,
      shape: "circle"
    }),

    render: (component, context) => {
      const radius =
        component.shape === "circle"
          ? "50%"
          : component.shape === "rounded"
            ? 16
            : 0;

      const src = mediaSrc(component, context);

      return (
        <div
          className="flex items-center justify-center overflow-hidden bg-indigo-100 text-indigo-600"
          style={{
            width: component.size,
            height: component.size,
            maxWidth: "100%",
            borderRadius: radius
          }}
        >
          {src ? (
            <img
              src={src}
              alt={context.text(component.alt)}
              draggable={false}
              className="h-full w-full object-cover"
            />
          ) : (
            <CircleUserRound
              size={component.size * 0.7}
              aria-label={component.alt}
            />
          )}
        </div>
      );
    }
  },

  video: {
    label: "Video",

    acceptsChildren: false,

    create: (key, id, parent) => ({
      ...base(key, id, parent),
      type: "video",
      asset: null,
      height: 300,
      fit: "contain",
      controls: true,
      autoplay: false,
      muted: true,
      loop: false,
      source: "upload",
      pip: true,
      fullscreen: true
    }),

    render: (component, context) => {
      const src = mediaSrc(component, context);

      if (!src) {
        return context.editing ? (
          <Placeholder type="video" />
        ) : null;
      }

      const embed = videoEmbedUrl(src);

      if (embed) {
        return (
          <iframe
            src={embed}
            title={context.text("Video")}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            className="block w-full border-0 bg-black"
            style={{
              height: component.layout ? "100%" : component.height
            }}
          />
        );
      }

      return (
        <video
          key={src}
          className="block w-full bg-black"
          src={src}
          poster={
            component.poster
              ? assetUrl(component.poster)
              : undefined
          }
          controls={!context.editing && component.controls}
          autoPlay={!context.editing && component.autoplay}
          muted={component.muted}
          loop={component.loop}
          playsInline
          preload="metadata"
          disablePictureInPicture={component.pip === false}
          controlsList={
            component.fullscreen === false
              ? "nofullscreen"
              : undefined
          }
          style={{
            ...mediaHeight(component, component.fit),
            height: component.layout
              ? "100%"
              : component.height
          }}
        />
      );
    }
  },

  audio: {
    label: "Audio",

    acceptsChildren: false,

    create: (key, id, parent) => ({
      ...base(key, id, parent),
      type: "audio",
      asset: null,
      loop: false,
      source: "upload"
    }),

    render: (component, context) => {
      const src = mediaSrc(component, context);

      if (!src) {
        return context.editing ? (
          <Placeholder type="audio" />
        ) : null;
      }

      return (
        <audio
          controls
          className="w-full"
          src={src}
          loop={component.loop}
          preload="metadata"
        />
      );
    }
  },

  icon: {
    label: "Icon",

    acceptsChildren: false,

    create: (key, id, parent) => ({
      ...base(key, id, parent),
      type: "icon",
      icon: "CircleUserRound",
      size: 40,
      strokeWidth: 2
    }),

    render: (component) => (
      <span className="inline-flex">
        <ZyntaxIcon
          name={component.icon}
          size={component.size}
          strokeWidth={component.strokeWidth}
        />
      </span>
    )
  },

  divider: {
    label: "Divider",

    acceptsChildren: false,

    create: (key, id, parent) => ({
      ...base(key, id, parent),
      type: "divider",
      thickness: 1
    }),

    render: (component) => (
      <div
        role="separator"
        className="w-full bg-slate-300"
        style={{
          height: component.thickness
        }}
      />
    )
  },

  spacer: {
    label: "Spacer",

    acceptsChildren: false,

    create: (key, id, parent) => ({
      ...base(key, id, parent),
      type: "spacer",
      height: 32
    }),

    render: (component, context) => (
      <div
        className={
          context.editing
            ? "zy-container-outline relative"
            : ""
        }
        style={{
          height: component.height
        }}
      >
        {/* Absolute, so the label adds no width that Preview lacks. */}
        {context.editing && (
          <span className="absolute inset-0 flex items-center justify-center whitespace-nowrap text-xs text-slate-400">
            {component.height}px
          </span>
        )}
      </div>
    )
  },

  textarea: {
    label: "Textarea",

    acceptsChildren: false,

    create: (key, id, parent) => ({
      ...base(key, id, parent),
      type: "textarea",
      label: "Message",
      placeholder: "Enter your message",
      rows: 4,
      required: false
    }),

    render: (component, context) => (
      <FieldControl
        component={component}
        editing={context.editing}
      />
    )
  },

  checkbox: {
    label: "Checkbox",

    acceptsChildren: false,

    create: (key, id, parent) => ({
      ...base(key, id, parent),
      type: "checkbox",
      label: "Remember me",
      checked: false,
      required: false
    }),

    render: (component, context) => (
      <FieldControl
        component={component}
        editing={context.editing}
      />
    )
  },

  dropdown: {
    label: "Dropdown",

    acceptsChildren: false,

    create: (key, id, parent) => ({
      ...base(key, id, parent),
      type: "dropdown",
      label: "Choose an option",
      options: ["Option 1", "Option 2", "Option 3"],
      required: false
    }),

    render: (component, context) => (
      <FieldControl
        component={component}
        editing={context.editing}
      />
    )
  },

  radio: {
    label: "Radio group",

    acceptsChildren: false,

    create: (key, id, parent) => ({
      ...base(key, id, parent),
      type: "radio",
      label: "Choose one",
      options: ["Option 1", "Option 2"],
      direction: "column",
      required: false
    }),

    render: (component, context) => (
      <FieldControl
        component={component}
        editing={context.editing}
      />
    )
  },

  checkboxGroup: {
    label: "Checkbox group",

    acceptsChildren: false,

    create: (key, id, parent) => ({
      ...base(key, id, parent),
      type: "checkboxGroup",
      label: "Select options",
      options: ["Option 1", "Option 2"],
      direction: "column",
      required: false
    }),

    render: (component, context) => (
      <FieldControl
        component={component}
        editing={context.editing}
      />
    )
  },

  toggle: {
    label: "Toggle switch",

    acceptsChildren: false,

    create: (key, id, parent) => ({
      ...base(key, id, parent),
      type: "toggle",
      label: "Enable option",
      checked: false,
      required: false
    }),

    render: (component, context) => (
      <FieldControl
        component={component}
        editing={context.editing}
      />
    )
  },

  rating: {
    label: "Rating",

    acceptsChildren: false,

    create: (key, id, parent) => ({
      ...base(key, id, parent),
      type: "rating",
      label: "Rate this",
      max: 5,
      required: false
    }),

    render: (component, context) => (
      <FieldControl
        component={component}
        editing={context.editing}
      />
    )
  },

  tags: {
    label: "Tags input",

    acceptsChildren: false,

    create: (key, id, parent) => ({
      ...base(key, id, parent),
      type: "tags",
      label: "Tags",
      placeholder: "Type and press Enter",
      required: false
    }),

    render: (component, context) => (
      <FieldControl
        component={component}
        editing={context.editing}
      />
    )
  },

  multiSelect: {
    label: "Multi-select",

    acceptsChildren: false,

    create: (key, id, parent) => ({
      ...base(key, id, parent),
      type: "multiSelect",
      label: "Select options",
      options: ["Option 1", "Option 2", "Option 3"],
      required: false
    }),

    render: (component, context) => (
      <FieldControl
        component={component}
        editing={context.editing}
      />
    )
  },

  autocomplete: {
    label: "Autocomplete",

    acceptsChildren: false,

    create: (key, id, parent) => ({
      ...base(key, id, parent),
      type: "autocomplete",
      label: "Search",
      placeholder: "Start typing",
      options: [],
      required: false
    }),

    render: (component, context) => (
      <FieldControl
        component={component}
        editing={context.editing}
      />
    )
  },

  fileUpload: {
    label: "File upload",

    acceptsChildren: false,

    create: (key, id, parent) => ({
      ...base(key, id, parent),
      type: "fileUpload",
      label: "Upload a file",
      kind: "file",
      multiple: false,
      required: false
    }),

    render: (component, context) => (
      <FieldControl
        component={component}
        editing={context.editing}
      />
    )
  },

  otp: {
    label: "OTP input",

    acceptsChildren: false,

    create: (key, id, parent) => ({
      ...base(key, id, parent),
      type: "otp",
      label: "Verification code",
      length: 6,
      required: false
    }),

    render: (component, context) => (
      <FieldControl
        component={component}
        editing={context.editing}
      />
    )
  },

  dateRange: {
    label: "Date range",

    acceptsChildren: false,

    create: (key, id, parent) => ({
      ...base(key, id, parent),
      type: "dateRange",
      label: "Date range",
      required: false
    }),

    render: (component, context) => (
      <FieldControl
        component={component}
        editing={context.editing}
      />
    )
  },

  badge: {
    label: "Badge",

    acceptsChildren: false,

    create: (key, id, parent) => ({
      ...base(key, id, parent),
      type: "badge",
      label: "New"
    }),

    render: (component, context) => {
      const dynamic = bound(component, context, "label");

      return (
        <span className="inline-flex rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-700">
          {dynamic !== undefined && dynamic !== null
            ? valueToString(dynamic)
            : context.text(component.label)}
        </span>
      );
    }
  },

  progress: {
    label: "Progress bar",

    acceptsChildren: false,

    create: (key, id, parent) => ({
      ...base(key, id, parent),
      type: "progress",
      value: 65,
      height: 12
    }),

    render: (component, context) => {
      const dynamic = bound(component, context, "value");
      const value = Math.min(
        100,
        Math.max(
          0,
          Number(
            dynamic !== undefined && dynamic !== null
              ? dynamic
              : component.value
          ) || 0
        )
      );

      return (
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={value}
          className="w-full overflow-hidden rounded-full bg-slate-200"
          style={{
            height: component.height
          }}
        >
          <div
            className="h-full rounded-full bg-indigo-600"
            style={{
              width: `${value}%`,
              backgroundColor: component.design?.textColor
            }}
          />
        </div>
      );
    }
  }
};
