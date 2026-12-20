import { describe, expect, it } from "vitest";

import { calculateAxisPosition } from "../lib/alignment";

describe("Zyntax smart alignment", () => {
  it("snaps content to the left boundary", () => {
    const result = calculateAxisPosition(
      4,
      500,
      100,
      true
    );

    expect(result.pixels).toBe(0);
    expect(result.percentage).toBe(0);
    expect(result.guide).toBe("start");
  });

  it("snaps content to the horizontal center", () => {
    const result = calculateAxisPosition(
      197,
      500,
      100,
      true
    );

    expect(result.pixels).toBe(200);
    expect(result.percentage).toBe(50);
    expect(result.guide).toBe("center");
  });

  it("snaps content to the right boundary", () => {
    const result = calculateAxisPosition(
      398,
      500,
      100,
      true
    );

    expect(result.pixels).toBe(400);
    expect(result.percentage).toBe(100);
    expect(result.guide).toBe("end");
  });

  it("prevents movement beyond the start", () => {
    const result = calculateAxisPosition(
      -100,
      500,
      100,
      false
    );

    expect(result.pixels).toBe(0);
  });

  it("prevents movement beyond the end", () => {
    const result = calculateAxisPosition(
      800,
      500,
      100,
      false
    );

    expect(result.pixels).toBe(400);
  });

  it("allows precise positioning when snapping is disabled", () => {
    const result = calculateAxisPosition(
      197,
      500,
      100,
      false
    );

    expect(result.pixels).toBe(197);
    expect(result.guide).toBeNull();
  });

  it("handles content as wide as its frame", () => {
    const result = calculateAxisPosition(
      100,
      500,
      500,
      true
    );

    expect(result.percentage).toBe(0);
    expect(result.pixels).toBe(0);
    expect(result.guide).toBeNull();
  });

  it("handles content larger than its frame", () => {
    const result = calculateAxisPosition(
      20,
      100,
      200,
      true
    );

    expect(result.percentage).toBe(0);
    expect(result.pixels).toBe(0);
  });

  it("supports vertical center snapping", () => {
    const result = calculateAxisPosition(
      39,
      120,
      40,
      true
    );

    expect(result.pixels).toBe(40);
    expect(result.percentage).toBe(50);
    expect(result.guide).toBe("center");
  });
});
