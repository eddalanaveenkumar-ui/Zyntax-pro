import { describe, expect, it } from "vitest";

import {
  AnimationSchema,
  DesignSchema,
  defaultAnimation
} from "../lib/design";

describe("Zyntax design validation", () => {
  it("accepts a normal button design", () => {
    const result = DesignSchema.safeParse({
      backgroundColor: "#6366F1",
      textColor: "#FFFFFF",
      borderRadius: 16,
      fontWeight: 600,
      shadow: "medium",
      opacity: 100,
      hoverScale: 1.05
    });

    expect(result.success).toBe(true);
  });

  it("accepts gradient backgrounds", () => {
    const result = DesignSchema.safeParse({
      gradientEnabled: true,
      backgroundColor: "#6366F1",
      gradientColor: "#9333EA",
      gradientAngle: 135
    });

    expect(result.success).toBe(true);
  });

  it("rejects invalid colors", () => {
    const result = DesignSchema.safeParse({
      backgroundColor: "not-a-color"
    });

    expect(result.success).toBe(false);
  });

  it("rejects arbitrary CSS values", () => {
    const result = DesignSchema.safeParse({
      backgroundColor: "url(example)"
    });

    expect(result.success).toBe(false);
  });

  it("rejects unregistered properties", () => {
    const result = DesignSchema.safeParse({
      customCSS: "body { display:none }"
    });

    expect(result.success).toBe(false);
  });

  it("rejects invalid opacity", () => {
    const result = DesignSchema.safeParse({
      opacity: 150
    });

    expect(result.success).toBe(false);
  });
});

describe("Zyntax animation validation", () => {
  it("accepts a slide animation", () => {
    const result = AnimationSchema.safeParse({
      ...defaultAnimation,
      name: "slideUp",
      duration: 800
    });

    expect(result.success).toBe(true);
  });

  it("accepts an infinite floating animation", () => {
    const result = AnimationSchema.safeParse({
      ...defaultAnimation,
      name: "float",
      infinite: true
    });

    expect(result.success).toBe(true);
  });

  it("rejects unsupported animation names", () => {
    const result = AnimationSchema.safeParse({
      ...defaultAnimation,
      name: "unknownAnimation"
    });

    expect(result.success).toBe(false);
  });

  it("rejects invalid animation duration", () => {
    const result = AnimationSchema.safeParse({
      ...defaultAnimation,
      duration: -100
    });

    expect(result.success).toBe(false);
  });

  it("rejects executable animation properties", () => {
    const result = AnimationSchema.safeParse({
      ...defaultAnimation,
      script: "customCode"
    });

    expect(result.success).toBe(false);
  });
});
