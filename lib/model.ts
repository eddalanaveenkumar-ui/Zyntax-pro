import type { CSSProperties } from "react";
import { z } from "zod";

import {
  AnimationSchema,
  ColorSchema,
  DesignSchema
} from "./design";

import { iconNames } from "./icons";
import { acceptsChildren } from "./layout/responsive-layout";

export const SCHEMA_VERSION = 1 as const;

export const NameSchema = z
  .string()
  .trim()
  .min(1, "A name is required.")
  .max(100, "Names cannot exceed 100 characters.");

export const RouteSchema = z
  .string()
  .max(200, "Routes cannot exceed 200 characters.")
  .regex(
    /^\/(?:(?::[a-z][A-Za-z0-9_]*|[a-z0-9]+(?:-[a-z0-9]+)*)(?:\/(?::[a-z][A-Za-z0-9_]*|[a-z0-9]+(?:-[a-z0-9]+)*))*)?$/,
    "Use / or a lowercase path such as /home, /account/settings or /watch/:id."
  );

export const FieldNameSchema = z
  .string()
  .trim()
  .regex(
    /^[A-Za-z][A-Za-z0-9_]{0,63}$/,
    "Use a letter followed by letters, numbers or underscores."
  );

export const BindingPathSchema = z
  .string()
  .max(300)
  .regex(
    /^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z0-9_]+)*$/,
    "Use a data path such as getProfile.data.name."
  );

export const ConditionSchema = z
  .object({
    path: BindingPathSchema,
    operator: z.enum([
      "equals",
      "notEquals",
      "contains",
      "greaterThan",
      "lessThan",
      "isEmpty",
      "isNotEmpty",
      "isTrue",
      "isFalse",
      "exists"
    ]),
    value: z.string().max(300).optional()
  })
  .strict();

export type Condition = z.infer<typeof ConditionSchema>;

export const conditionOperators = [
  "equals",
  "notEquals",
  "contains",
  "greaterThan",
  "lessThan",
  "isEmpty",
  "isNotEmpty",
  "isTrue",
  "isFalse",
  "exists"
] as const;

export const ValidationSchema = z
  .object({
    required: z.boolean().optional(),
    emailFormat: z.boolean().optional(),
    minLength: z.number().int().min(0).max(10000).optional(),
    maxLength: z.number().int().min(0).max(10000).optional(),
    pattern: z.string().max(300).optional(),
    min: z.number().finite().optional(),
    max: z.number().finite().optional(),
    integer: z.boolean().optional(),
    step: z.number().positive().max(10000).optional(),
    phoneFormat: z.boolean().optional(),
    countryCode: z.string().max(10).optional(),
    urlFormat: z.boolean().optional(),
    httpsOnly: z.boolean().optional(),
    allowedProtocols: z
      .array(z.enum(["http:", "https:"]))
      .max(2)
      .optional(),
    minDate: z.string().max(40).optional(),
    maxDate: z.string().max(40).optional(),
    minSelections: z.number().int().min(0).max(1000).optional(),
    maxSelections: z.number().int().min(1).max(1000).optional(),
    mustBeChecked: z.boolean().optional(),
    matchField: z.string().max(100).optional(),
    fileTypes: z.array(z.string().max(120)).max(30).optional(),
    maxFileSizeMb: z.number().min(0).max(1000).optional(),
    maxFiles: z.number().int().min(1).max(100).optional(),
    minWidth: z.number().int().min(0).max(10000).optional(),
    maxWidth: z.number().int().min(0).max(10000).optional(),
    minHeight: z.number().int().min(0).max(10000).optional(),
    maxHeight: z.number().int().min(0).max(10000).optional(),
    maxDurationSec: z.number().min(0).max(86400).optional(),
    otpLength: z.number().int().min(3).max(10).optional(),
    uppercase: z.boolean().optional(),
    lowercase: z.boolean().optional(),
    number: z.boolean().optional(),
    special: z.boolean().optional(),
    validateOn: z
      .enum(["submit", "blur", "change"])
      .optional(),
    errorMessage: z.string().max(300).optional(),
    errorColor: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/)
      .optional(),
    errorBorderColor: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/)
      .optional(),
    successColor: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/)
      .optional(),
    focusBorderColor: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/)
      .optional(),
    errorFontSize: z.number().int().min(8).max(40).optional(),
    showErrorIcon: z.boolean().optional(),
    showSuccessIcon: z.boolean().optional()
  })
  .strict();

export type FieldValidation = z.infer<
  typeof ValidationSchema
>;

export const inputTypes = [
  "text",
  "email",
  "password",
  "number",
  "tel",
  "search",
  "url",
  "date",
  "time",
  "datetime-local",
  "month",
  "week",
  "color",
  "range",
  "hidden",
  "otp",
  "currency",
  "radio",
  "checkboxGroup",
  "toggle",
  "rating",
  "multiSelect",
  "autocomplete",
  "tags",
  "file",
  "dateRange"
] as const;

export type InputType = (typeof inputTypes)[number];

export const RepeaterSchema = z
  .object({
    enabled: z.boolean(),
    source: z.string().max(300),
    keyField: z.string().max(100).optional(),
    layout: z.enum([
      "list",
      "row",
      "grid",
      "carousel",
      "pagination",
      "loadMore",
      "infinite"
    ]),
    gap: z.number().int().min(0).max(200),
    columns: z
      .object({
        desktop: z.number().int().min(1).max(12),
        tablet: z.number().int().min(1).max(12),
        mobile: z.number().int().min(1).max(12)
      })
      .strict(),
    maxItems: z.number().int().min(1).max(200),
    emptyText: z.string().max(200).optional(),
    loadingText: z.string().max(200).optional(),
    errorText: z.string().max(200).optional()
  })
  .strict();

export type Repeater = z.infer<typeof RepeaterSchema>;

export const ComponentIdSchema = z
  .string()
  .regex(
    /^[A-Za-z][A-Za-z0-9_-]{0,63}$/,
    "Use a letter followed by letters, numbers, underscores or hyphens."
  );

const KeySchema = z.string().uuid();

export const VariableNameSchema = z
  .string()
  .regex(
    /^[A-Za-z][A-Za-z0-9_]{0,63}$/,
    "Enter a valid variable name."
  );

export const ActionSchema = z.discriminatedUnion("type", [
  z.object({
    key: KeySchema,
    type: z.literal("navigate"),
    route: RouteSchema,
    params: z
      .record(z.string().max(100), z.string().max(500))
      .optional()
  }).strict(),

  z.object({
    key: KeySchema,
    type: z.literal("notify"),
    message: z.string()
      .trim()
      .min(1, "Enter a notification message.")
      .max(500)
  }).strict(),

  z.object({
    key: KeySchema,
    type: z.literal("setVariable"),
    name: VariableNameSchema,
    value: z.string().max(1000)
  }).strict(),

  z.object({
    key: KeySchema,
    type: z.literal("navigateBack")
  }).strict(),

  z.object({
    key: KeySchema,
    type: z.literal("openUrl"),
    url: z.string().trim().min(1).max(2000),
    newTab: z.boolean().optional()
  }).strict(),

  z.object({
    key: KeySchema,
    type: z.literal("callApi"),
    apiId: KeySchema,
    bodyFromForm: z.boolean().optional(),
    continueOnError: z.boolean().optional()
  }).strict(),

  z.object({
    key: KeySchema,
    type: z.literal("refreshApi"),
    apiId: KeySchema
  }).strict(),

  z.object({
    key: KeySchema,
    type: z.literal("toggleVariable"),
    name: VariableNameSchema
  }).strict(),

  z.object({
    key: KeySchema,
    type: z.literal("incrementVariable"),
    name: VariableNameSchema,
    by: z.number().finite().min(-100000).max(100000).optional()
  }).strict(),

  z.object({
    key: KeySchema,
    type: z.literal("decrementVariable"),
    name: VariableNameSchema,
    by: z.number().finite().min(-100000).max(100000).optional()
  }).strict(),

  z.object({
    key: KeySchema,
    type: z.literal("scrollTo"),
    target: z.string().trim().min(1).max(200)
  }).strict(),

  z.object({
    key: KeySchema,
    type: z.literal("loadCurrentUser")
  }).strict(),

  z.object({
    key: KeySchema,
    type: z.literal("logout")
  }).strict()
]);

export const WorkflowSchema = z
  .array(ActionSchema)
  .max(30, "A workflow may contain up to 30 actions.")
  .superRefine((actions, ctx) => {
    const keys = new Set<string>();

    actions.forEach((action, index) => {
      if (keys.has(action.key)) {
        ctx.addIssue({
          code: "custom",
          path: [index, "key"],
          message: "Duplicate workflow action key."
        });
      }

      keys.add(action.key);
    });
  });

const spacing = z.number().int().min(0).max(128);

export const PositionSchema = z
  .object({
    x: z.number().min(0).max(100),
    y: z.number().min(0).max(100),
    width: z.number().min(10).max(100),
    frameHeight: z.number().int().min(48).max(1200),
    snap: z.boolean()
  })
  .strict();

export type ComponentPosition = z.infer<
  typeof PositionSchema
>;

/*
 * Free-form layout in pixels, relative to the parent frame
 * content box (or the page canvas for top-level components).
 * Legacy projects without this field keep their flow layout
 * or their old percentage position.
 */
export const LayoutSchema = z
  .object({
    x: z.number().finite().min(-10000).max(10000),
    y: z.number().finite().min(-10000).max(10000),
    width: z.number().finite().min(1).max(10000),
    height: z.number().finite().min(1).max(10000),
    rotation: z.number().min(-360).max(360).optional(),
    zIndex: z.number().int().min(-1000).max(1000).optional(),
    locked: z.boolean().optional()
  })
  .strict();

export type ComponentLayout = z.infer<
  typeof LayoutSchema
>;

export const FrameSchema = z
  .object({
    width: z.number().int().min(320).max(3840),
    height: z.number().int().min(240).max(2160)
  })
  .strict();

export type CanvasFrame = z.infer<typeof FrameSchema>;

export const DEFAULT_CANVAS: CanvasFrame = {
  width: 1440,
  height: 900
};

export const PageLayoutSettingsSchema = z.object({
  waterFlow: z.boolean().default(false),
  scrolling: z.boolean().default(false),
  sheetHeight: z.number().int().min(100).max(100000).default(900),
  showViewportGuides: z.boolean().default(true)
}).strict();

export const ResponsiveLayoutSchema = z.object({
  mode: z.enum(["free", "row", "column", "grid", "block"]),
  widthMode: z.enum(["fixed", "fill", "hug", "percentage"]),
  heightMode: z.enum(["fixed", "fill", "hug", "percentage"]),
  width: z.number().min(0).max(100000),
  height: z.number().min(0).max(100000),
  x: z.number().min(-100000).max(100000),
  y: z.number().min(-100000).max(100000),
  minWidth: z.number().min(0).max(100000).optional(),
  maxWidth: z.number().min(0).max(100000).optional(),
  minHeight: z.number().min(0).max(100000).optional(),
  gap: z.number().min(0).max(1000),
  rowGap: z.number().min(0).max(1000).optional(),
  columnGap: z.number().min(0).max(1000).optional(),
  padding: z.number().min(0).max(1000),
  columns: z.number().int().min(1).max(24),
  minColumnWidth: z.number().min(40).max(5000),
  wrap: z.boolean(),
  alignItems: z.enum(["start", "center", "end", "stretch"]),
  justifyContent: z.enum(["start", "center", "end", "space-between", "space-around", "space-evenly"])
}).strict();

export type ResponsiveLayout = z.infer<typeof ResponsiveLayoutSchema>;
export type PageLayoutSettingsData = z.infer<typeof PageLayoutSettingsSchema>;

const shared = {
  key: KeySchema,
  id: ComponentIdSchema,
  parent: KeySchema.nullable(),
  visible: z.boolean(),
  margin: spacing,
  padding: spacing,
  design: DesignSchema.optional(),
  animation: AnimationSchema.optional(),
  layout: LayoutSchema.optional(),
  responsiveLayout: ResponsiveLayoutSchema.optional(),
  bindings: z
    .record(z.string().max(60), BindingPathSchema)
    .optional(),
  visibility: ConditionSchema.optional(),
  repeat: RepeaterSchema.optional(),
  onClick: WorkflowSchema.optional()
};

const layout = {
  direction: z.enum(["column", "row"]),
  gap: spacing
};

const typography = {
  content: z.string().max(5000),
  size: z.number().int().min(10).max(96)
};

export const AssetSchema = z
  .string()
  .regex(
    /^[a-f0-9]{64}\.(png|jpg|webp|gif|mp4|webm|mp3|wav)$/,
    "Invalid media reference."
  );

const imageAsset = AssetSchema.refine(
  (value) => /\.(png|jpg|webp|gif)$/.test(value),
  "Expected an image."
);

const videoAsset = AssetSchema.refine(
  (value) => /\.(mp4|webm)$/.test(value),
  "Expected a video."
);

const audioAsset = AssetSchema.refine(
  (value) => /\.(mp3|wav)$/.test(value),
  "Expected an audio file."
);

const mediaFit = z.enum(["cover", "contain", "fill"]);

export const ComponentSchema = z.discriminatedUnion("type", [
  z.object({
    ...shared,
    ...layout,
    type: z.literal("container"),
    tag: z.enum(["div", "section", "header", "footer", "main", "article", "aside", "nav"]).optional(),
    layoutMode: z.enum(["free", "block", "inline", "row", "column", "grid"]).optional(),
    columns: z.number().int().min(1).max(12).optional(),
    rows: z.number().int().min(1).max(12).optional(),
    columnGap: z.number().min(0).max(500).optional(),
    rowGap: z.number().min(0).max(500).optional(),
    minimumItemWidth: z.number().min(1).max(2000).optional(),
    responsiveGrid: z.boolean().optional()
  }).strict(),

  z.object({
    ...shared,
    ...typography,
    type: z.literal("heading"),
    position: PositionSchema.optional()
  }).strict(),

  z.object({
    ...shared,
    ...typography,
    type: z.literal("text"),
    position: PositionSchema.optional()
  }).strict(),

  z.object({
    ...shared,
    type: z.literal("button"),
    position: PositionSchema.optional(),
    label: z.string().trim().min(1).max(200),
    disabled: z.boolean(),
    onClick: WorkflowSchema
  }).strict(),

  z.object({
    ...shared,
    type: z.literal("input"),
    position: PositionSchema.optional(),
    label: z.string().trim().min(1).max(200),
    placeholder: z.string().max(500),
    required: z.boolean(),
    inputType: z.enum(inputTypes).optional(),
    fieldName: FieldNameSchema.optional(),
    defaultValue: z.string().max(1000).optional(),
    options: z.array(z.string().max(200)).max(100).optional(),
    accept: z.string().max(200).optional(),
    multiple: z.boolean().optional(),
    validation: ValidationSchema.optional(),
    showPasswordToggle: z.boolean().optional(),
    showStrength: z.boolean().optional(),
    showRequirements: z.boolean().optional(),
    bindVariable: VariableNameSchema.optional()
  }).strict(),

  z.object({
    ...shared,
    ...layout,
    type: z.literal("form"),
    submitLabel: z.string().trim().min(1).max(200),
    submitBounds: z.object({
      x: z.number().finite().min(0).max(20000),
      y: z.number().finite().min(0).max(20000),
      width: z.number().finite().min(1).max(20000),
      height: z.number().finite().min(1).max(20000)
    }).strict().optional(),
    onSubmit: WorkflowSchema,
    name: FieldNameSchema.optional(),
    formLayout: z
      .enum(["vertical", "horizontal", "grid", "free"])
      .optional(),
    align: z
      .enum(["start", "center", "end", "stretch"])
      .optional(),
    autoHeight: z.boolean().optional(),
    submitOnEnter: z.boolean().optional(),
    validateOn: z
      .enum(["submit", "blur", "change"])
      .optional(),
    showValidationErrors: z.boolean().optional(),
    requestFormat: z
      .enum(["json", "multipart", "urlencoded"])
      .optional(),
    autoCollect: z.boolean().optional(),
    bodyFields: z
      .array(
        z
          .object({
            key: z
              .string()
              .min(1)
              .max(100)
              .regex(
                /^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)*$/,
                "Use letters, numbers, underscores and dots."
              ),
            source: z.string().min(1).max(100),
            type: z.enum([
              "string",
              "number",
              "boolean",
              "array",
              "object"
            ])
          })
          .strict()
      )
      .max(100)
      .optional()
  }).strict(),

  z.object({
    ...shared,
    type: z.literal("image"),
    position: PositionSchema.optional(),
    asset: imageAsset.nullable(),
    alt: z.string().max(300),
    height: z.number().int().min(20).max(1500),
    fit: mediaFit,
    source: z.enum(["upload", "url", "dynamic"]).optional(),
    url: z.string().max(2000).optional(),
    loading: z.enum(["lazy", "eager"]).optional(),
    objectPosition: z.string().max(40).optional(),
    clickable: z.boolean().optional(),
    fallback: imageAsset.nullable().optional()
  }).strict(),

  z.object({
    ...shared,
    type: z.literal("logo"),
    position: PositionSchema.optional(),
    asset: imageAsset.nullable(),
    alt: z.string().max(300),
    height: z.number().int().min(20).max(600),
    fit: mediaFit,
    url: z.string().max(2000).optional()
  }).strict(),

  z.object({
    ...shared,
    type: z.literal("avatar"),
    position: PositionSchema.optional(),
    asset: imageAsset.nullable(),
    alt: z.string().max(300),
    size: z.number().int().min(20).max(500),
    shape: z.enum(["circle", "rounded", "square"]),
    url: z.string().max(2000).optional()
  }).strict(),

  z.object({
    ...shared,
    type: z.literal("video"),
    position: PositionSchema.optional(),
    asset: videoAsset.nullable(),
    height: z.number().int().min(50).max(1500),
    fit: mediaFit,
    controls: z.boolean(),
    autoplay: z.boolean(),
    muted: z.boolean(),
    loop: z.boolean(),
    source: z.enum(["upload", "url", "dynamic"]).optional(),
    url: z.string().max(2000).optional(),
    poster: imageAsset.nullable().optional(),
    pip: z.boolean().optional(),
    fullscreen: z.boolean().optional()
  }).strict(),

  z.object({
    ...shared,
    type: z.literal("audio"),
    position: PositionSchema.optional(),
    asset: audioAsset.nullable(),
    loop: z.boolean(),
    source: z.enum(["upload", "url", "dynamic"]).optional(),
    url: z.string().max(2000).optional()
  }).strict(),

  z.object({
    ...shared,
    type: z.literal("icon"),
    position: PositionSchema.optional(),
    icon: z.enum(iconNames),
    size: z.number().int().min(8).max(500),
    strokeWidth: z.number().min(0.5).max(5)
  }).strict(),

  z.object({
    ...shared,
    type: z.literal("divider"),
    thickness: z.number().int().min(1).max(50)
  }).strict(),

  z.object({
    ...shared,
    type: z.literal("spacer"),
    height: z.number().int().min(1).max(1500)
  }).strict(),

  z.object({
    ...shared,
    type: z.literal("textarea"),
    position: PositionSchema.optional(),
    label: z.string().max(200),
    placeholder: z.string().max(500),
    rows: z.number().int().min(2).max(30),
    required: z.boolean(),
    fieldName: FieldNameSchema.optional(),
    validation: ValidationSchema.optional(),
    bindVariable: VariableNameSchema.optional()
  }).strict(),

  z.object({
    ...shared,
    type: z.literal("checkbox"),
    position: PositionSchema.optional(),
    label: z.string().max(200),
    checked: z.boolean(),
    required: z.boolean(),
    fieldName: FieldNameSchema.optional(),
    validation: ValidationSchema.optional()
  }).strict(),

  z.object({
    ...shared,
    type: z.literal("dropdown"),
    position: PositionSchema.optional(),
    label: z.string().max(200),
    options: z.array(z.string().max(200)).min(1).max(100),
    required: z.boolean(),
    fieldName: FieldNameSchema.optional(),
    multiple: z.boolean().optional(),
    validation: ValidationSchema.optional(),
    bindVariable: VariableNameSchema.optional()
  }).strict(),

  z.object({
    ...shared,
    type: z.literal("link"),
    position: PositionSchema.optional(),
    label: z.string().max(300),
    href: z.string().max(2000),
    linkType: z
      .enum([
        "internal",
        "external",
        "email",
        "phone",
        "section",
        "download",
        "dynamic"
      ])
      .optional(),
    newTab: z.boolean().optional(),
    underline: z.enum(["none", "hover", "always"]).optional(),
    pageKey: z.string().uuid().optional()
  }).strict(),

  z.object({
    ...shared,
    type: z.literal("radio"),
    position: PositionSchema.optional(),
    label: z.string().max(200),
    options: z.array(z.string().max(200)).min(1).max(100),
    fieldName: FieldNameSchema.optional(),
    direction: z.enum(["row", "column"]).optional(),
    required: z.boolean(),
    defaultValue: z.string().max(200).optional(),
    validation: ValidationSchema.optional()
  }).strict(),

  z.object({
    ...shared,
    type: z.literal("checkboxGroup"),
    position: PositionSchema.optional(),
    label: z.string().max(200),
    options: z.array(z.string().max(200)).min(1).max(100),
    fieldName: FieldNameSchema.optional(),
    direction: z.enum(["row", "column"]).optional(),
    required: z.boolean(),
    validation: ValidationSchema.optional()
  }).strict(),

  z.object({
    ...shared,
    type: z.literal("toggle"),
    position: PositionSchema.optional(),
    label: z.string().max(200),
    fieldName: FieldNameSchema.optional(),
    checked: z.boolean(),
    required: z.boolean(),
    validation: ValidationSchema.optional()
  }).strict(),

  z.object({
    ...shared,
    type: z.literal("rating"),
    position: PositionSchema.optional(),
    label: z.string().max(200),
    fieldName: FieldNameSchema.optional(),
    max: z.number().int().min(3).max(10),
    required: z.boolean(),
    validation: ValidationSchema.optional()
  }).strict(),

  z.object({
    ...shared,
    type: z.literal("tags"),
    position: PositionSchema.optional(),
    label: z.string().max(200),
    placeholder: z.string().max(500),
    fieldName: FieldNameSchema.optional(),
    required: z.boolean(),
    validation: ValidationSchema.optional()
  }).strict(),

  z.object({
    ...shared,
    type: z.literal("multiSelect"),
    position: PositionSchema.optional(),
    label: z.string().max(200),
    options: z.array(z.string().max(200)).min(1).max(100),
    fieldName: FieldNameSchema.optional(),
    required: z.boolean(),
    validation: ValidationSchema.optional()
  }).strict(),

  z.object({
    ...shared,
    type: z.literal("autocomplete"),
    position: PositionSchema.optional(),
    label: z.string().max(200),
    placeholder: z.string().max(500),
    options: z.array(z.string().max(200)).max(100),
    fieldName: FieldNameSchema.optional(),
    required: z.boolean(),
    validation: ValidationSchema.optional()
  }).strict(),

  z.object({
    ...shared,
    type: z.literal("fileUpload"),
    position: PositionSchema.optional(),
    label: z.string().max(200),
    kind: z.enum([
      "file",
      "image",
      "video",
      "audio",
      "document",
      "avatar"
    ]),
    accept: z.string().max(200).optional(),
    multiple: z.boolean(),
    fieldName: FieldNameSchema.optional(),
    required: z.boolean(),
    validation: ValidationSchema.optional()
  }).strict(),

  z.object({
    ...shared,
    type: z.literal("otp"),
    position: PositionSchema.optional(),
    label: z.string().max(200),
    length: z.number().int().min(3).max(10),
    fieldName: FieldNameSchema.optional(),
    required: z.boolean(),
    validation: ValidationSchema.optional()
  }).strict(),

  z.object({
    ...shared,
    type: z.literal("dateRange"),
    position: PositionSchema.optional(),
    label: z.string().max(200),
    fieldName: FieldNameSchema.optional(),
    required: z.boolean(),
    validation: ValidationSchema.optional()
  }).strict(),

  z.object({
    ...shared,
    type: z.literal("badge"),
    position: PositionSchema.optional(),
    label: z.string().max(200)
  }).strict(),

  z.object({
    ...shared,
    type: z.literal("progress"),
    position: PositionSchema.optional(),
    value: z.number().min(0).max(100),
    height: z.number().int().min(2).max(100)
  }).strict()
]);

export type ComponentDefinition = z.infer<typeof ComponentSchema>;
export type ComponentType = ComponentDefinition["type"];

export type PositionableComponent = Exclude<
  ComponentDefinition,
  { type: "container" | "form" | "divider" | "spacer" }
>;

export function isPositionable(
  component: ComponentDefinition
): component is PositionableComponent {
  return (
    component.type !== "container" &&
    component.type !== "form" &&
    component.type !== "divider" &&
    component.type !== "spacer"
  );
}

const positionWidthTypes: string[] = [
  "input",
  "textarea",
  "dropdown",
  "image",
  "video",
  "audio",
  "progress",
  "link",
  "radio",
  "checkboxGroup",
  "multiSelect",
  "autocomplete",
  "tags",
  "fileUpload",
  "otp",
  "dateRange",
  "rating"
];

export function hasPositionWidth(
  component: PositionableComponent
): boolean {
  return positionWidthTypes.includes(component.type);
}

export function defaultPosition(
  component: PositionableComponent
): ComponentPosition {
  const wide = hasPositionWidth(component);

  return {
    x: 0,
    y: 50,
    width: wide ? 60 : 100,
    frameHeight: wide ? 160 : 120,
    snap: true
  };
}
export type Action = z.infer<typeof ActionSchema>;
export type Workflow = z.infer<typeof WorkflowSchema>;

export const PageAccessSchema = z
  .object({
    type: z.enum([
      "public",
      "guest",
      "authenticated",
      "role",
      "conditional"
    ]),
    roles: z.array(z.string().trim().min(1).max(50)).max(20).optional(),
    redirectTo: RouteSchema.optional(),
    returnAfterLogin: z.boolean().optional(),
    condition: ConditionSchema.optional()
  })
  .strict();

export type PageAccess = z.infer<typeof PageAccessSchema>;

export const ApiSchema = z
  .object({
    key: KeySchema,
    name: FieldNameSchema,
    method: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE"]),
    url: z
      .string()
      .trim()
      .min(1)
      .max(2000)
      .refine(
        (value) =>
          (value.startsWith("/") || /^https?:\/\//i.test(value)) &&
          !/\s/.test(value),
        "Use an http(s) URL or a path that starts with /."
      ),
    authentication: z
      .enum(["none", "cookie", "bearer"])
      .optional(),
    trigger: z.enum([
      "pageLoad",
      "buttonClick",
      "formSubmit",
      "valueChange",
      "manual"
    ]),
    timeoutMs: z.number().int().min(500).max(60000),
    headers: z
      .array(
        z
          .object({
            key: z.string().trim().min(1).max(100),
            value: z.string().max(1000)
          })
          .strict()
      )
      .max(30)
      .optional(),
    query: z
      .array(
        z
          .object({
            key: z.string().trim().min(1).max(100),
            value: z.string().max(1000)
          })
          .strict()
      )
      .max(30)
      .optional(),
    body: z.string().max(20000).optional()
  })
  .strict();

export type ApiConfig = z.infer<typeof ApiSchema>;

export const VariableSchema = z
  .object({
    key: KeySchema,
    name: VariableNameSchema,
    initialValue: z.string().max(1000)
  })
  .strict();

export type UiVariable = z.infer<typeof VariableSchema>;

export const AuthSettingsSchema = z
  .object({
    enabled: z.boolean(),
    sessionType: z.enum(["cookie", "bearer", "none"]),
    loginApiKey: KeySchema.nullable().optional(),
    currentUserApiKey: KeySchema.nullable().optional(),
    logoutApiKey: KeySchema.nullable().optional(),
    loginPage: RouteSchema,
    afterLogin: RouteSchema,
    afterLogout: RouteSchema,
    unauthorizedPage: RouteSchema.optional()
  })
  .strict();

export type AuthSettings = z.infer<typeof AuthSettingsSchema>;

export const defaultAuthSettings: AuthSettings = {
  enabled: false,
  sessionType: "cookie",
  loginApiKey: null,
  currentUserApiKey: null,
  logoutApiKey: null,
  loginPage: "/login",
  afterLogin: "/",
  afterLogout: "/login"
};

export const ReusableDesignSchema = z
  .object({
    key: KeySchema,
    name: NameSchema,
    width: z.number().int().min(1).max(3840),
    height: z.number().int().min(1).max(2160),
    components: z.array(ComponentSchema).max(200)
  })
  .strict();

export type ReusableDesign = z.infer<
  typeof ReusableDesignSchema
>;

/*
 * Background images are linked, not uploaded. Only https is
 * accepted, since browsers block http images on https sites.
 */
export const ImageUrlSchema = z
  .string()
  .trim()
  .max(2048, "This image link is too long.")
  .refine(
    (value) => {
      if (!/^https:\/\//i.test(value)) return false;

      try {
        return Boolean(new URL(value));
      } catch {
        return false;
      }
    },
    "Enter an image link that starts with https://"
  );

export const PageBackgroundSchema = z
  .object({
    color: ColorSchema.optional(),
    image: ImageUrlSchema.optional(),
    imageFit: z
      .enum(["cover", "contain", "stretch", "tile"])
      .optional()
  })
  .strict();

export type PageBackground = z.infer<typeof PageBackgroundSchema>;

export const PageSchema = z.object({
  key: KeySchema,
  name: NameSchema,
  route: RouteSchema,
  components: z.array(ComponentSchema).max(300),
  canvas: FrameSchema.optional(),
  waterFlow: z.boolean().optional(),
  scrolling: z.boolean().optional(),
  sheetHeight: z.number().int().min(240).max(100000).optional(),
  autoGrow: z.boolean().optional(),
  smoothScrolling: z.boolean().optional(),
  layoutSettings: PageLayoutSettingsSchema.optional(),
  background: PageBackgroundSchema.optional(),
  access: PageAccessSchema.optional(),
  parameters: z
    .array(
      z
        .object({
          name: FieldNameSchema,
          sample: z.string().max(200)
        })
        .strict()
    )
    .max(20)
    .optional()
}).strict().superRefine((page, ctx) => {
  const byKey = new Map<string, ComponentDefinition>();
  const ids = new Set<string>();

  function problem(index: number, field: string, message: string) {
    ctx.addIssue({
      code: "custom",
      path: ["components", index, field],
      message
    });
  }

  page.components.forEach((component, index) => {
    if (byKey.has(component.key)) {
      problem(index, "key", "Duplicate internal component key.");
    }

    if (ids.has(component.id)) {
      problem(index, "id", "Component IDs must be unique on this page.");
    }

    byKey.set(component.key, component);
    ids.add(component.id);
  });

  page.components.forEach((component, index) => {
    const seen = new Set<string>([component.key]);
    let parentKey = component.parent;
    let depth = 0;

    while (parentKey !== null) {
      if (seen.has(parentKey)) {
        problem(index, "parent", "Component nesting contains a cycle.");
        break;
      }

      seen.add(parentKey);

      const parent = byKey.get(parentKey);

      if (!parent) {
        problem(index, "parent", "Parent component does not exist.");
        break;
      }

      if (!acceptsChildren(parent.type)) {
        problem(index, "parent", `Component "${parent.id}" cannot contain children.`);
        break;
      }

      if (component.type === "form" && parent.type === "form") {
        problem(index, "parent", "Forms cannot be nested inside forms.");
        break;
      }

      depth++;

      if (depth > 12) {
        problem(index, "parent", "Maximum nesting depth is 12.");
        break;
      }

      parentKey = parent.parent;
    }
  });
});

export const DefinitionSchema = z.object({
  version: z.literal(SCHEMA_VERSION),
  startPageKey: z.string().uuid().optional(),
  pages: z.array(PageSchema).min(1).max(50),
  apis: z.array(ApiSchema).max(50).optional(),
  variables: z.array(VariableSchema).max(50).optional(),
  auth: AuthSettingsSchema.optional(),
  library: z.array(ReusableDesignSchema).max(50).optional()
}).strict().superRefine((definition, ctx) => {
  const routes = new Set<string>();
  const keys = new Set<string>();
  const apiKeys = new Set<string>();
  const apiNames = new Set<string>();
  const variableNames = new Set<string>();

  for (const [index, api] of (definition.apis ?? []).entries()) {
    if (apiKeys.has(api.key)) {
      ctx.addIssue({
        code: "custom",
        path: ["apis", index, "key"],
        message: "Duplicate API key."
      });
    }

    if (apiNames.has(api.name)) {
      ctx.addIssue({
        code: "custom",
        path: ["apis", index, "name"],
        message: "API names must be unique."
      });
    }

    apiKeys.add(api.key);
    apiNames.add(api.name);
  }

  for (const [index, variable] of (
    definition.variables ?? []
  ).entries()) {
    if (variableNames.has(variable.name)) {
      ctx.addIssue({
        code: "custom",
        path: ["variables", index, "name"],
        message: "Variable names must be unique."
      });
    }

    variableNames.add(variable.name);
  }

  const libraryKeys = new Set<string>();

  for (const [index, design] of (
    definition.library ?? []
  ).entries()) {
    if (libraryKeys.has(design.key)) {
      ctx.addIssue({
        code: "custom",
        path: ["library", index, "key"],
        message: "Duplicate reusable component key."
      });
    }

    libraryKeys.add(design.key);
  }

  if (definition.auth?.enabled) {
    for (const [field, value] of [
      ["loginApiKey", definition.auth.loginApiKey],
      ["currentUserApiKey", definition.auth.currentUserApiKey],
      ["logoutApiKey", definition.auth.logoutApiKey]
    ] as const) {
      if (value && !apiKeys.has(value)) {
        ctx.addIssue({
          code: "custom",
          path: ["auth", field],
          message: "The selected authentication API does not exist."
        });
      }
    }
  }

  for (const [pageIndex, page] of definition.pages.entries()) {
    const names = new Set<string>();

    for (const [paramIndex, param] of (
      page.parameters ?? []
    ).entries()) {
      if (names.has(param.name)) {
        ctx.addIssue({
          code: "custom",
          path: ["pages", pageIndex, "parameters", paramIndex, "name"],
          message: "Route parameter names must be unique."
        });
      }

      names.add(param.name);
    }
  }

  if (
    definition.startPageKey &&
    !definition.pages.some(
      (page) => page.key === definition.startPageKey
    )
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["startPageKey"],
      message: "The startup page does not exist."
    });
  }

  definition.pages.forEach((page, index) => {
    if (routes.has(page.route)) {
      ctx.addIssue({
        code: "custom",
        path: ["pages", index, "route"],
        message: `Duplicate route: ${page.route}`
      });
    }

    if (keys.has(page.key)) {
      ctx.addIssue({
        code: "custom",
        path: ["pages", index, "key"],
        message: "Duplicate page key."
      });
    }

    routes.add(page.route);
    keys.add(page.key);
  });

  // A dynamic route cannot use the same shape twice.
  const shapes = new Set<string>();

  for (const [index, page] of definition.pages.entries()) {
    const shape = page.route.replace(/:[a-z][A-Za-z0-9_]*/g, ":");

    if (shapes.has(shape)) {
      ctx.addIssue({
        code: "custom",
        path: ["pages", index, "route"],
        message: `Duplicate route pattern: ${page.route}`
      });
    }

    shapes.add(shape);
  }

  if (!routes.has("/")) {
    ctx.addIssue({
      code: "custom",
      path: ["pages"],
      message: "A project must have a root page at /."
    });
  }
});

export type PageDefinition = z.infer<typeof PageSchema>;
export type AppDefinition = z.infer<typeof DefinitionSchema>;

export interface StoredProject {
  id: string;
  name: string;
  revision: number;
  definition: AppDefinition;
  createdAt: string;
  updatedAt: string;
}

export type ProjectSummary = Pick<
  StoredProject,
  "id" | "name" | "revision" | "updatedAt"
>;

export function newPage(name: string, route: string): PageDefinition {
  return {
    key: crypto.randomUUID(),
    name,
    route,
    components: [],
    canvas: { ...DEFAULT_CANVAS }
  };
}

export function routeParameters(route: string): string[] {
  return route
    .split("/")
    .filter((segment) => segment.startsWith(":"))
    .map((segment) => segment.slice(1));
}

export function isDynamicRoute(route: string): boolean {
  return routeParameters(route).length > 0;
}

export function matchRoute(
  pattern: string,
  path: string
): Record<string, string> | null {
  const patternParts = pattern.split("/").filter(Boolean);
  const pathParts = path.split("/").filter(Boolean);

  if (patternParts.length !== pathParts.length) return null;

  const params: Record<string, string> = {};

  for (let index = 0; index < patternParts.length; index++) {
    const segment = patternParts[index];
    const value = pathParts[index];

    if (segment.startsWith(":")) {
      try {
        params[segment.slice(1)] = decodeURIComponent(value);
      } catch {
        params[segment.slice(1)] = value;
      }
    } else if (segment !== value) {
      return null;
    }
  }

  return params;
}

export function fillRoute(
  pattern: string,
  params: Record<string, string>
): string {
  const patternParts = pattern.split("/");

  const filled = patternParts.map((segment) => {
    if (!segment.startsWith(":")) return segment;

    const name = segment.slice(1);
    const value = params[name];

    return value === undefined || value === ""
      ? encodeURIComponent("")
      : encodeURIComponent(String(value));
  });

  return filled.join("/") || "/";
}

export interface RouteMatch {
  page: PageDefinition;
  params: Record<string, string>;
}

export function matchPage(
  pages: PageDefinition[],
  path: string
): RouteMatch | null {
  let fallback: RouteMatch | null = null;

  for (const page of pages) {
    const params = matchRoute(page.route, path);

    if (!params) continue;

    if (!isDynamicRoute(page.route)) {
      return { page, params };
    }

    if (!fallback) fallback = { page, params };
  }

  return fallback;
}

export function pageCanvas(page: PageDefinition): CanvasFrame {
  return page.canvas ?? DEFAULT_CANVAS;
}

/*
 * Pages created before free-form layout stay in flow mode
 * until a component receives pixel layout bounds.
 */
export function pageUsesCanvas(page: PageDefinition): boolean {
  return (
    Boolean(page.canvas) ||
    page.components.some((component) =>
      Boolean(component.layout)
    )
  );
}

const backgroundSizes = {
  cover: "cover",
  contain: "contain",
  stretch: "100% 100%",
  tile: "auto"
};

export function pageBackgroundStyle(
  background?: PageBackground
): CSSProperties | undefined {
  if (!background?.color && !background?.image) return undefined;

  const style: CSSProperties = {
    backgroundColor: background.color ?? "#ffffff"
  };

  if (background.image) {
    const fit = background.imageFit ?? "cover";

    // Quotes and backslashes would end the CSS string early.
    const url = new URL(background.image).href.replace(
      /["\\]/g,
      encodeURIComponent
    );

    style.backgroundImage = `url("${url}")`;
    style.backgroundSize = backgroundSizes[fit];
    style.backgroundRepeat =
      fit === "tile" ? "repeat" : "no-repeat";
    style.backgroundPosition =
      fit === "tile" ? "left top" : "center";
  }

  return style;
}

export function componentLayoutStyle(
  layout?: ComponentLayout
): CSSProperties | undefined {
  if (!layout) return undefined;

  return {
    position: "absolute",
    left: layout.x,
    top: layout.y,
    width: layout.width,
    height: layout.height,
    boxSizing: "border-box",
    transform: layout.rotation
      ? `rotate(${layout.rotation}deg)`
      : undefined,
    zIndex: layout.zIndex
  };
}

const layoutSizes: Record<
  ComponentType,
  { width: number; height: number }
> = {
  heading: { width: 360, height: 56 },
  text: { width: 280, height: 48 },
  button: { width: 140, height: 44 },
  input: { width: 280, height: 72 },
  link: { width: 180, height: 32 },
  radio: { width: 240, height: 96 },
  checkboxGroup: { width: 240, height: 108 },
  toggle: { width: 180, height: 44 },
  rating: { width: 180, height: 64 },
  tags: { width: 280, height: 84 },
  multiSelect: { width: 260, height: 110 },
  autocomplete: { width: 260, height: 72 },
  fileUpload: { width: 300, height: 120 },
  otp: { width: 280, height: 84 },
  dateRange: { width: 300, height: 72 },
  textarea: { width: 300, height: 130 },
  checkbox: { width: 160, height: 28 },
  dropdown: { width: 260, height: 72 },
  image: { width: 280, height: 200 },
  logo: { width: 180, height: 64 },
  avatar: { width: 96, height: 96 },
  video: { width: 320, height: 200 },
  audio: { width: 300, height: 54 },
  icon: { width: 48, height: 48 },
  divider: { width: 280, height: 8 },
  spacer: { width: 120, height: 32 },
  badge: { width: 80, height: 28 },
  progress: { width: 240, height: 16 },
  container: { width: 360, height: 220 },
  form: { width: 360, height: 280 }
};

export function defaultLayoutFor(
  type: ComponentType,
  x = 40,
  y = 40
): ComponentLayout {
  const size = layoutSizes[type] ?? {
    width: 240,
    height: 72
  };

  return {
    x,
    y,
    width: size.width,
    height: size.height
  };
}

export function newDefinition(): AppDefinition {
  return {
    version: SCHEMA_VERSION,
    pages: [newPage("Home", "/")],
    apis: [],
    variables: [],
    library: []
  };
}

export function formatValidationError(error: z.ZodError): string {
  return error.issues
    .slice(0, 5)
    .map((issue) => {
      const path = issue.path.join(".");
      return path ? `${path}: ${issue.message}` : issue.message;
    })
    .join("\n");
}
