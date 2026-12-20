import { z } from "zod";

export const ColorSchema = z
  .string()
  .regex(
    /^#[0-9a-fA-F]{6}$/,
    "Enter a valid hexadecimal color."
  );

export const fontFamilies = [
  "Arial",
  "Helvetica",
  "Verdana",
  "Georgia",
  "Tahoma",
  "Trebuchet MS",
  "Times New Roman",
  "Courier New",
  "system-ui",
  "monospace",
  "serif",
  "sans-serif"
] as const;

export const animationNames = [
  "none",
  "fadeIn",
  "slideUp",
  "slideDown",
  "slideLeft",
  "slideRight",
  "zoomIn",
  "zoomOut",
  "bounce",
  "pulse",
  "shake",
  "rotate",
  "flip",
  "float",
  "glow"
] as const;

export const DesignSchema = z
  .object({
    backgroundColor: ColorSchema.optional(),

    textColor: ColorSchema.optional(),

    borderColor: ColorSchema.optional(),

    borderWidth: z.number().int().min(0).max(30).optional(),

    borderRadius: z.number().int().min(0).max(500).optional(),

    borderStyle: z
      .enum(["solid", "dashed", "dotted", "double", "none"])
      .optional(),

    gradientEnabled: z.boolean().optional(),

    gradientColor: ColorSchema.optional(),

    gradientAngle: z.number().min(0).max(360).optional(),

    fontFamily: z.enum(fontFamilies).optional(),

    fontWeight: z.number().int().min(100).max(900).optional(),

    fontSize: z.number().min(8).max(150).optional(),

    textAlign: z
      .enum(["left", "center", "right", "justify"])
      .optional(),

    letterSpacing: z.number().min(-3).max(30).optional(),

    opacity: z.number().min(0).max(100).optional(),

    shadow: z
      .enum([
        "none",
        "small",
        "medium",
        "large",
        "extraLarge",
        "inner"
      ])
      .optional(),

    hoverBackground: ColorSchema.optional(),

    hoverColor: ColorSchema.optional(),

    hoverScale: z.number().min(0.5).max(1.5).optional(),

    transitionDuration: z
      .number()
      .int()
      .min(0)
      .max(5000)
      .optional(),

    width: z.number().min(5).max(100).optional(),

    minHeight: z.number().min(0).max(2000).optional()
  })
  .strict();

export const AnimationSchema = z
  .object({
    name: z.enum(animationNames),

    duration: z.number().int().min(100).max(30000),

    delay: z.number().int().min(0).max(30000),

    easing: z.enum([
      "linear",
      "ease",
      "ease-in",
      "ease-out",
      "ease-in-out"
    ]),

    trigger: z.enum(["load", "hover", "click"]),

    repeat: z.number().int().min(1).max(100),

    infinite: z.boolean()
  })
  .strict();

export type Design = z.infer<typeof DesignSchema>;

export type ComponentAnimation = z.infer<
  typeof AnimationSchema
>;

export const defaultAnimation: ComponentAnimation = {
  name: "none",
  duration: 600,
  delay: 0,
  easing: "ease-out",
  trigger: "load",
  repeat: 1,
  infinite: false
};

export const shadows = {
  none: "none",
  small: "0 2px 4px rgba(0,0,0,0.08)",
  medium: "0 4px 12px rgba(0,0,0,0.12)",
  large: "0 10px 25px rgba(0,0,0,0.16)",
  extraLarge: "0 20px 45px rgba(0,0,0,0.20)",
  inner: "inset 0 2px 8px rgba(0,0,0,0.15)"
};
