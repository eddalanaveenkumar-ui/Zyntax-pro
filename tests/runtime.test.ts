import { describe, expect, it } from "vitest";

import {
  executeWorkflow,
  interpolate
} from "../lib/runtime";

import type { Workflow } from "../lib/model";

describe("workflow execution", () => {
  it("navigates to a project page", () => {
    const workflow: Workflow = [
      {
        key: crypto.randomUUID(),
        type: "navigate",
        route: "/home"
      }
    ];

    const result = executeWorkflow(
      workflow,
      "/",
      {},
      ["/", "/home"]
    );

    expect(result.route).toBe("/home");
    expect(result.error).toBeNull();
  });

  it("executes actions in order", () => {
    const workflow: Workflow = [
      {
        key: crypto.randomUUID(),
        type: "setVariable",
        name: "message",
        value: "Welcome"
      },
      {
        key: crypto.randomUUID(),
        type: "notify",
        message: "{{message}}!"
      }
    ];

    const result = executeWorkflow(
      workflow,
      "/",
      {},
      ["/"]
    );

    expect(result.variables.message).toBe("Welcome");
    expect(result.notifications).toEqual(["Welcome!"]);
  });

  it("reports missing destinations without navigating", () => {
    const result = executeWorkflow(
      [
        {
          key: crypto.randomUUID(),
          type: "navigate",
          route: "/missing"
        }
      ],
      "/",
      {},
      ["/"]
    );

    expect(result.route).toBe("/");
    expect(result.error).toContain("Page not found");
  });

  it("clears page variables on navigation", () => {
    const result = executeWorkflow(
      [
        {
          key: crypto.randomUUID(),
          type: "navigate",
          route: "/home"
        }
      ],
      "/",
      { message: "Old value" },
      ["/", "/home"]
    );

    expect(result.variables).toEqual({});
  });

  it("stops executing after navigation", () => {
    const result = executeWorkflow(
      [
        {
          key: crypto.randomUUID(),
          type: "navigate",
          route: "/home"
        },
        {
          key: crypto.randomUUID(),
          type: "notify",
          message: "Should not run"
        }
      ],
      "/",
      {},
      ["/", "/home"]
    );

    expect(result.notifications).toEqual([]);
  });

  it("does not mutate caller-owned variables", () => {
    const variables = { message: "Before" };

    executeWorkflow(
      [
        {
          key: crypto.randomUUID(),
          type: "setVariable",
          name: "message",
          value: "After"
        }
      ],
      "/",
      variables,
      ["/"]
    );

    expect(variables.message).toBe("Before");
  });

  it("does not evaluate expressions", () => {
    expect(interpolate("{{1+1}}", {})).toBe("{{1+1}}");

    expect(
      interpolate("Hello {{name}}", { name: "Sam" })
    ).toBe("Hello Sam");
  });
});
