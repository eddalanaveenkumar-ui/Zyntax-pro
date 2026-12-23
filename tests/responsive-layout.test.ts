import { describe, expect, it } from "vitest";
import { DEFAULT_PAGE_LAYOUT, getContainerStyle, getDefaultLayout, getElementStyle, resolveSize, withPageLayoutSettings } from "../lib/layout/responsive-layout";
import { canInsertInto, insertIntoContainer, isDescendant } from "../lib/layout/container-tree";
import { PageLayoutSettingsSchema, PageSchema, ResponsiveLayoutSchema, newDefinition } from "../lib/model";

const base = { key: "a", type: "container", parent: null };

describe("responsive layout primitives", () => {
  it("resolves size modes and clamps percentages", () => {
    expect(resolveSize("fill", 30)).toBe("100%");
    expect(resolveSize("hug", 30)).toBe("auto");
    expect(resolveSize("percentage", 140)).toBe("100%");
    expect(resolveSize("fixed", 0)).toBe("1px");
  });

  it("makes grid columns auto-fit for Water Flow", () => {
    const style = getContainerStyle(getDefaultLayout("grid"), true);
    expect(style.display).toBe("grid");
    expect(style.gridTemplateColumns).toContain("auto-fit");
  });

  it("keeps free children positioned but flows row children", () => {
    const layout = { ...getDefaultLayout("text"), widthMode: "fill" as const, x: 20, y: 30 };
    expect(getElementStyle(layout, "free", false)).toMatchObject({ position: "absolute", left: 20, top: 30 });
    expect(getElementStyle(layout, "row", true)).toMatchObject({ position: "relative", flex: "1 1 min(100%, 240px)" });
  });

  it("validates layout and page setting bounds", () => {
    expect(ResponsiveLayoutSchema.safeParse(getDefaultLayout("grid")).success).toBe(true);
    expect(PageLayoutSettingsSchema.safeParse({ waterFlow: true, scrolling: true, sheetHeight: 4000, showViewportGuides: false }).success).toBe(true);
    expect(PageLayoutSettingsSchema.safeParse({ waterFlow: false, scrolling: false, sheetHeight: 2, showViewportGuides: true }).success).toBe(false);
  });

  it.each([
    ["Water Flow", { waterFlow: true }],
    ["Scroll", { scrolling: true, sheetHeight: 1800 }],
    ["Guides", { scrolling: true, showViewportGuides: false }]
  ])("produces a valid page when %s is toggled", (_label, changes) => {
    const settings = { ...DEFAULT_PAGE_LAYOUT, ...changes };
    const result = PageSchema.safeParse(withPageLayoutSettings(newDefinition().pages[0], settings));
    expect(result.error?.issues).toBeUndefined();
    expect(result.data).toMatchObject({
      waterFlow: settings.waterFlow,
      scrolling: settings.scrolling,
      sheetHeight: settings.sheetHeight,
      layoutSettings: settings
    });
    expect(result.data).not.toHaveProperty("showViewportGuides");
  });

  it("prevents circular container moves and inserts valid children", () => {
    const tree = [base, { key: "b", type: "container", parent: "a" }, { key: "c", type: "text", parent: null }];
    expect(isDescendant(tree, "a", "b")).toBe(true);
    expect(canInsertInto(tree, tree[0], "b")).toBe(false);
    expect(insertIntoContainer(tree, tree[2], "a").find((item) => item.key === "c")?.parent).toBe("a");
    expect(insertIntoContainer(tree, tree[2], "c")).toBe(tree);
  });
});
