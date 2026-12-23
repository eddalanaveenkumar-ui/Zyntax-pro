import { describe, expect, it } from "vitest";

import { snapBounds } from "../lib/alignment";

import {
  ComponentSchema,
  DefinitionSchema,
  LayoutSchema,
  PageSchema,
  defaultLayoutFor,
  newDefinition,
  newPage,
  pageBackgroundStyle,
  pageCanvas,
  pageUsesCanvas,
  type ComponentDefinition
} from "../lib/model";

import {
  arrangeComponent,
  duplicateComponents,
  groupComponents,
  pasteComponents,
  ungroupComponent
} from "../lib/tree";

function button(
  key: string,
  id: string,
  overrides: Record<string, unknown> = {}
): ComponentDefinition {
  return {
    key,
    id,
    parent: null,
    visible: true,
    margin: 0,
    padding: 0,
    type: "button",
    label: "Sign In",
    disabled: false,
    onClick: [],
    ...overrides
  } as ComponentDefinition;
}

describe("free-form layout model", () => {
  it("accepts pixel layout bounds on a component", () => {
    const result = ComponentSchema.safeParse(
      button(crypto.randomUUID(), "loginButton", {
        layout: {
          x: 24,
          y: 320,
          width: 352,
          height: 56,
          rotation: 0,
          zIndex: 5,
          locked: false
        }
      })
    );

    expect(result.success).toBe(true);
  });

  it("rejects invalid layout bounds", () => {
    expect(
      LayoutSchema.safeParse({
        x: 0,
        y: 0,
        width: 0,
        height: 40
      }).success
    ).toBe(false);

    expect(
      LayoutSchema.safeParse({
        x: 0,
        y: 0,
        width: 100,
        height: 40,
        customCSS: "color:red"
      }).success
    ).toBe(false);
  });

  it("keeps old projects without layout or canvas valid", () => {
    const definition = newDefinition();

    delete definition.pages[0].canvas;

    definition.pages[0].components.push(
      button(crypto.randomUUID(), "button1")
    );

    expect(DefinitionSchema.safeParse(definition).success).toBe(
      true
    );
    expect(pageUsesCanvas(definition.pages[0])).toBe(false);
    expect(pageCanvas(definition.pages[0])).toEqual({
      width: 1440,
      height: 900
    });
  });

  it("creates new pages with a desktop canvas", () => {
    const page = newPage("Home", "/");

    expect(page.canvas).toEqual({
      width: 1440,
      height: 900
    });
    expect(pageUsesCanvas(page)).toBe(true);
    expect(PageSchema.safeParse(page).success).toBe(true);
  });

  it("detects canvas pages from layout components", () => {
    const page = newPage("Home", "/");

    delete page.canvas;

    page.components.push(
      button(crypto.randomUUID(), "button1", {
        layout: defaultLayoutFor("button", 40, 60)
      })
    );

    expect(pageUsesCanvas(page)).toBe(true);
  });

  it("provides default sizes per component type", () => {
    expect(defaultLayoutFor("button", 10, 20)).toEqual({
      x: 10,
      y: 20,
      width: 140,
      height: 44
    });

    expect(defaultLayoutFor("image").width).toBe(280);
  });
});

describe("sibling alignment guides", () => {
  it("snaps to a sibling left edge", () => {
    const result = snapBounds(
      { x: 103, y: 200, width: 100, height: 40 },
      [{ x: 100, y: 40, width: 120, height: 40 }],
      { width: 800, height: 600 }
    );

    expect(result.x).toBe(100);
    expect(result.vertical).toContain(100);
  });

  it("snaps to a sibling center", () => {
    const result = snapBounds(
      { x: 148, y: 200, width: 100, height: 40 },
      [{ x: 100, y: 40, width: 200, height: 40 }],
      { width: 800, height: 600 }
    );

    expect(result.x).toBe(150);
    expect(result.vertical).toContain(200);
  });

  it("snaps to the parent center", () => {
    const result = snapBounds(
      { x: 348, y: 10, width: 100, height: 40 },
      [],
      { width: 800, height: 600 }
    );

    expect(result.x).toBe(350);
    expect(result.vertical).toContain(400);
  });

  it("does not snap when disabled", () => {
    const result = snapBounds(
      { x: 103, y: 200, width: 100, height: 40 },
      [{ x: 100, y: 40, width: 120, height: 40 }],
      { width: 800, height: 600 },
      6,
      false
    );

    expect(result.x).toBe(103);
    expect(result.vertical).toEqual([]);
  });
});

describe("layer tree operations", () => {
  it("duplicates a selection with new keys and IDs", () => {
    const key = crypto.randomUUID();
    const components = [
      button(key, "button1", {
        layout: { x: 10, y: 20, width: 100, height: 40 }
      })
    ];

    const clones = duplicateComponents(components, [key]);

    expect(clones).toHaveLength(1);
    expect(clones[0].key).not.toBe(key);
    expect(clones[0].id).toBe("button1-copy");
    expect(clones[0].layout).toEqual({
      x: 26,
      y: 36,
      width: 100,
      height: 40
    });
  });

  it("duplicates children with their parent", () => {
    const containerKey = crypto.randomUUID();
    const childKey = crypto.randomUUID();

    const components: ComponentDefinition[] = [
      {
        key: containerKey,
        id: "container1",
        parent: null,
        visible: true,
        margin: 0,
        padding: 0,
        type: "container",
        direction: "column",
        gap: 8
      },
      button(childKey, "button1", {
        parent: containerKey
      })
    ];

    const clones = duplicateComponents(components, [
      containerKey
    ]);

    expect(clones).toHaveLength(2);

    const cloneContainer = clones.find(
      (item) => item.type === "container"
    )!;

    const cloneChild = clones.find(
      (item) => item.type === "button"
    )!;

    expect(cloneChild.parent).toBe(cloneContainer.key);
    expect(cloneChild.key).not.toBe(childKey);
  });

  it("arranges layers within the same parent", () => {
    const a = button(crypto.randomUUID(), "a");
    const b = button(crypto.randomUUID(), "b");
    const c = button(crypto.randomUUID(), "c");
    const components = [a, b, c];

    expect(
      arrangeComponent(components, a.key, "front").map(
        (item) => item.id
      )
    ).toEqual(["b", "c", "a"]);

    expect(
      arrangeComponent(components, c.key, "back").map(
        (item) => item.id
      )
    ).toEqual(["c", "a", "b"]);

    expect(
      arrangeComponent(components, a.key, "forward").map(
        (item) => item.id
      )
    ).toEqual(["b", "a", "c"]);

    expect(
      arrangeComponent(components, c.key, "backward").map(
        (item) => item.id
      )
    ).toEqual(["a", "c", "b"]);
  });

  it("pastes copied components at the page root with new IDs", () => {
    const key = crypto.randomUUID();
    const existing = [
      button(key, "button1", {
        layout: { x: 10, y: 20, width: 100, height: 40 }
      })
    ];

    const stored = existing.map((item) => ({ ...item }));
    const pasted = pasteComponents(stored, existing);

    expect(pasted).toHaveLength(1);
    expect(pasted[0].key).not.toBe(key);
    expect(pasted[0].id).toBe("button1-copy");
    expect(pasted[0].parent).toBeNull();
    expect(pasted[0].layout).toEqual({
      x: 26,
      y: 36,
      width: 100,
      height: 40
    });
  });

  it("groups and ungroups page-level elements", () => {
    const a = button(crypto.randomUUID(), "a", {
      layout: { x: 100, y: 100, width: 100, height: 40 }
    });

    const b = button(crypto.randomUUID(), "b", {
      layout: { x: 300, y: 200, width: 120, height: 50 }
    });

    const bounds = {
      [a.key]: { x: 100, y: 100, width: 100, height: 40 },
      [b.key]: { x: 300, y: 200, width: 120, height: 50 }
    };

    const grouped = groupComponents(
      [a, b],
      [a.key, b.key],
      bounds
    );

    expect(grouped).not.toBeNull();

    const group = grouped!.components.find(
      (item) => item.key === grouped!.groupKey
    )!;

    expect(group.type).toBe("container");
    expect(group.layout).toEqual({
      x: 100,
      y: 100,
      width: 320,
      height: 150
    });

    const childA = grouped!.components.find(
      (item) => item.key === a.key
    )!;

    expect(childA.parent).toBe(grouped!.groupKey);
    expect(childA.layout).toEqual({
      x: 0,
      y: 0,
      width: 100,
      height: 40
    });

    const ungrouped = ungroupComponent(
      grouped!.components,
      grouped!.groupKey
    );

    expect(
      ungrouped.some((item) => item.key === grouped!.groupKey)
    ).toBe(false);

    const restoredA = ungrouped.find(
      (item) => item.key === a.key
    )!;

    expect(restoredA.parent).toBeNull();
    expect(restoredA.layout).toEqual({
      x: 100,
      y: 100,
      width: 100,
      height: 40
    });
  });
});

describe("page background", () => {
  const image = "https://example.com/photo.jpg";

  it("stays optional and keeps color, image and fit when saved", () => {
    const page = newPage("Home", "/");
    const background = {
      color: "#ff8800",
      image,
      imageFit: "contain" as const
    };

    expect(PageSchema.parse(page).background).toBeUndefined();
    expect(
      PageSchema.parse({ ...page, background }).background
    ).toEqual(background);
  });

  it.each([
    ["http link", "http://example.com/photo.jpg"],
    ["embedded data", "data:image/png;base64,AAAA"],
    ["script", "javascript:alert(1)"],
    ["plain text", "my photo"],
    ["missing host", "https://"]
  ])("rejects an image given as %s", (_label, value) => {
    expect(
      PageSchema.safeParse({
        ...newPage("Home", "/"),
        background: { image: value }
      }).success
    ).toBe(false);
  });

  it("leaves pages without a background untouched", () => {
    expect(pageBackgroundStyle(undefined)).toBeUndefined();
    expect(pageBackgroundStyle({})).toBeUndefined();
  });

  it("fills the page with the image by default, over the color", () => {
    expect(
      pageBackgroundStyle({ color: "#112233", image })
    ).toEqual({
      backgroundColor: "#112233",
      backgroundImage: `url("${image}")`,
      backgroundSize: "cover",
      backgroundRepeat: "no-repeat",
      backgroundPosition: "center"
    });
  });

  it("does not let a link break out of the CSS url", () => {
    expect(
      pageBackgroundStyle({
        image: 'https://example.com/a.png?x="),url(\\b'
      })?.backgroundImage
    ).toBe('url("https://example.com/a.png?x=%22),url(%5Cb")');
  });
});
