import { describe, expect, it } from "vitest";
import { DEFAULT_PAGE_LAYOUT, getContainerStyle, getDefaultLayout, getElementStyle, growWithChildren, resolveSize, usesAutoLayout, withPageLayoutSettings } from "../lib/layout/responsive-layout";
import { canInsertInto, insertIntoContainer, isDescendant, siblingAfterPoint } from "../lib/layout/container-tree";
import { PageLayoutSettingsSchema, PageSchema, ResponsiveLayoutSchema, newDefinition } from "../lib/model";
import { createPaletteComponent, paletteGroups } from "../lib/palette";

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

  it("lets every container in the palette hold elements and other containers", () => {
    const ids = paletteGroups.flatMap((group) => group.items).filter((item) => item.type === "container").map((item) => item.id);
    expect(ids).toEqual(expect.arrayContaining(["container", "section", "header", "footer", "main", "article", "aside", "navigation", "grid"]));

    for (const id of ids) {
      const parent = createPaletteComponent(id, [], null)!;
      const button = createPaletteComponent("button", [parent], null)!;
      const section = createPaletteComponent("section", [parent, button], null)!;
      const page = [parent, button, section];
      const nested = insertIntoContainer(insertIntoContainer(page, button, parent.key), section, parent.key);
      expect(nested.filter((item) => item.parent === parent.key).map((item) => item.id)).toEqual([button.id, section.id]);
      // The parent can never end up inside its own child.
      expect(insertIntoContainer(nested, nested.find((item) => item.key === parent.key)!, section.key)).toBe(nested);
    }
  });

  it("inserts a child before a given sibling", () => {
    const tree = [base, { key: "b", type: "text", parent: "a" }, { key: "c", type: "text", parent: "a" }, { key: "d", type: "text", parent: null }];
    const order = (before: string | null) => insertIntoContainer(tree, tree[3], "a", before).filter((item) => item.parent === "a").map((item) => item.key);
    expect(order("b")).toEqual(["d", "b", "c"]);
    expect(order("c")).toEqual(["b", "d", "c"]);
    expect(order(null)).toEqual(["b", "c", "d"]);
  });

  it("finds the drop position from the pointer", () => {
    const stacked = [{ key: "a", box: { x: 0, y: 0, width: 200, height: 40 } }, { key: "b", box: { x: 0, y: 50, width: 200, height: 40 } }];
    expect(siblingAfterPoint(stacked, { x: 190, y: 5 }, false)).toBe("a");
    expect(siblingAfterPoint(stacked, { x: 10, y: 35 }, false)).toBe("b");
    expect(siblingAfterPoint(stacked, { x: 10, y: 300 }, false)).toBeNull();
    const row = [{ key: "a", box: { x: 0, y: 20, width: 50, height: 40 } }, { key: "b", box: { x: 60, y: 20, width: 50, height: 40 } }];
    expect(siblingAfterPoint(row, { x: 65, y: 0 }, true)).toBe("b");
    expect(siblingAfterPoint(row, { x: 105, y: 0 }, true)).toBeNull();
    expect(siblingAfterPoint([], { x: 0, y: 0 }, true)).toBeNull();
  });

  it("grows containers that arrange their children, but not free ones", () => {
    const column = createPaletteComponent("container", [], null)!;
    const free = { ...column, layoutMode: "free" } as typeof column;
    expect(usesAutoLayout(column)).toBe(true);
    expect(usesAutoLayout(free)).toBe(false);
    expect(usesAutoLayout(undefined)).toBe(false);
    expect(growWithChildren(column, { height: 220 })).toMatchObject({ height: "auto", minHeight: 220 });
    expect(growWithChildren(free, { height: 220 })).toEqual({ height: 220 });
  });
});
