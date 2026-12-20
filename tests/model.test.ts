import { describe, expect, it } from "vitest";

import {
  ActionSchema,
  ComponentSchema,
  DefinitionSchema,
  RouteSchema,
  newDefinition,
  newPage
} from "../lib/model";

function baseComponent() {
  return {
    key: crypto.randomUUID(),
    id: "button1",
    parent: null,
    visible: true,
    margin: 0,
    padding: 0,
    type: "button" as const,
    label: "Go to Home",
    disabled: false,
    onClick: []
  };
}

describe("routes", () => {
  it.each([
    "/",
    "/home",
    "/account/settings",
    "/my-page",
    "/page2"
  ])("accepts %s", (route) => {
    expect(RouteSchema.safeParse(route).success).toBe(true);
  });

  it.each([
    "",
    "home",
    "//example.com",
    "https://example.com",
    "/../admin",
    "/home/",
    "/home?next=/admin",
    "/home#section",
    "/a//b",
    "/%2fadmin",
    "/Hello",
    "/a b",
    "javascript:alert(1)",
    "/\\example.com"
  ])("rejects %s", (route) => {
    expect(RouteSchema.safeParse(route).success).toBe(false);
  });
});

describe("application definition", () => {
  it("creates a valid project with a root page", () => {
    const definition = newDefinition();

    expect(DefinitionSchema.parse(definition)).toEqual(
      definition
    );

    expect(definition.pages[0].route).toBe("/");
  });

  it("rejects duplicate routes", () => {
    const definition = newDefinition();

    definition.pages.push(newPage("Other", "/"));

    expect(
      DefinitionSchema.safeParse(definition).success
    ).toBe(false);
  });

  it("rejects projects without a root page", () => {
    const definition = newDefinition();

    definition.pages[0].route = "/home";

    expect(
      DefinitionSchema.safeParse(definition).success
    ).toBe(false);
  });

  it("rejects unknown schema versions", () => {
    expect(
      DefinitionSchema.safeParse({
        ...newDefinition(),
        version: 2
      }).success
    ).toBe(false);
  });

  it("rejects unknown component types", () => {
    expect(
      ComponentSchema.safeParse({
        ...baseComponent(),
        type: "script"
      }).success
    ).toBe(false);
  });

  it("rejects malformed properties", () => {
    expect(
      ComponentSchema.safeParse({
        ...baseComponent(),
        padding: -100
      }).success
    ).toBe(false);
  });

  it("rejects unregistered fields", () => {
    expect(
      ComponentSchema.safeParse({
        ...baseComponent(),
        customJavaScript: "alert(1)"
      }).success
    ).toBe(false);
  });

  it("rejects missing parents", () => {
    const definition = newDefinition();

    definition.pages[0].components.push({
      ...baseComponent(),
      parent: crypto.randomUUID()
    });

    expect(
      DefinitionSchema.safeParse(definition).success
    ).toBe(false);
  });

  it("rejects duplicate component IDs", () => {
    const definition = newDefinition();

    definition.pages[0].components.push(
      baseComponent(),
      baseComponent()
    );

    expect(
      DefinitionSchema.safeParse(definition).success
    ).toBe(false);
  });

  it("rejects component hierarchy cycles", () => {
    const a = crypto.randomUUID();
    const b = crypto.randomUUID();

    const definition = newDefinition();

    definition.pages[0].components = [
      {
        key: a,
        id: "container1",
        type: "container",
        parent: b,
        visible: true,
        padding: 0,
        margin: 0,
        gap: 8,
        direction: "column"
      },
      {
        key: b,
        id: "container2",
        type: "container",
        parent: a,
        visible: true,
        padding: 0,
        margin: 0,
        gap: 8,
        direction: "column"
      }
    ];

    expect(
      DefinitionSchema.safeParse(definition).success
    ).toBe(false);
  });
});

describe("workflow validation", () => {
  it("rejects unsupported actions", () => {
    expect(
      ActionSchema.safeParse({
        key: crypto.randomUUID(),
        type: "executeJavaScript",
        code: "alert(1)"
      }).success
    ).toBe(false);
  });

  it("rejects external navigation", () => {
    expect(
      ActionSchema.safeParse({
        key: crypto.randomUUID(),
        type: "navigate",
        route: "https://example.com"
      }).success
    ).toBe(false);
  });
});
