import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("server rejects invalid application definitions", async ({
  request
}) => {
  const created = await request.post("/api/projects", {
    data: {
      op: "create",
      name: `Validation ${Date.now()}`
    }
  });

  expect(created.status()).toBe(201);

  const project = await created.json();
  const root = project.definition.pages[0];

  async function attempt(definition: unknown) {
    const response = await request.post("/api/projects", {
      data: {
        op: "save",
        id: project.id,
        revision: project.revision,
        definition
      }
    });

    expect(response.status()).toBe(400);

    const body = await response.json();

    expect(body.error).toBeTruthy();
  }

  try {
    for (const route of [
      "home",
      "https://example.com",
      "//example.com",
      "/../admin",
      "/bad route",
      "/home?redirect=1"
    ]) {
      await attempt({
        version: 1,
        pages: [
          root,
          {
            ...root,
            key: randomUUID(),
            route
          }
        ]
      });
    }

    // Duplicate route.
    await attempt({
      version: 1,
      pages: [
        root,
        {
          ...root,
          key: randomUUID()
        }
      ]
    });

    // Malformed component array.
    await attempt({
      version: 1,
      pages: [
        {
          ...root,
          components: "not an array"
        }
      ]
    });

    // Unsupported component type.
    await attempt({
      version: 1,
      pages: [
        {
          ...root,
          components: [
            {
              key: randomUUID(),
              type: "script"
            }
          ]
        }
      ]
    });

    const button = {
      key: randomUUID(),
      id: "button1",
      type: "button",
      parent: null,
      margin: 0,
      padding: 0,
      label: "Continue",
      visible: true,
      disabled: false
    };

    // Unsupported action and unsafe navigation.
    for (const action of [
      {
        key: randomUUID(),
        type: "executeJavaScript",
        code: "alert(1)"
      },
      {
        key: randomUUID(),
        type: "navigate",
        route: "https://example.com"
      }
    ]) {
      await attempt({
        version: 1,
        pages: [
          {
            ...root,
            components: [
              {
                ...button,
                onClick: [action]
              }
            ]
          }
        ]
      });
    }

    // Confirm that rejected writes didn't alter saved data.
    const read = await request.post("/api/projects", {
      data: {
        op: "read",
        id: project.id
      }
    });

    const unchanged = await read.json();

    expect(unchanged.revision).toBe(project.revision);
    expect(unchanged.definition).toEqual(project.definition);
  } finally {
    await request.post("/api/projects", {
      data: {
        op: "delete",
        id: project.id,
        revision: project.revision
      }
    });
  }
});

test("server rejects malformed JSON", async ({ request }) => {
  const result = await request.post("/api/projects", {
    headers: {
      "Content-Type": "application/json"
    },
    data: "{invalid"
  });

  expect(result.status()).toBe(400);
});

test("server rejects unknown API commands", async ({
  request
}) => {
  const result = await request.post("/api/projects", {
    data: {
      op: "somethingUnsupported"
    }
  });

  expect(result.status()).toBe(400);
});
