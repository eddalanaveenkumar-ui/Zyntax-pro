import { describe, expect, it } from "vitest";

import {
  ComponentSchema,
  DefinitionSchema,
  PageSchema,
  RouteSchema,
  defaultAuthSettings,
  fillRoute,
  matchPage,
  matchRoute,
  newDefinition,
  newPage,
  type ApiConfig,
  type ComponentDefinition,
  type PageDefinition
} from "../lib/model";

import {
  evaluateCondition,
  evaluatePageAccess,
  interpolateData,
  resolvePath,
  resolveValue
} from "../lib/data";

import {
  buildFormBody,
  collectFormFields,
  defaultFormValues,
  maskPreviewJson,
  validateFieldValue,
  validateFields,
  type FieldComponent
} from "../lib/forms";

import {
  builtInTemplates,
  instantiateTemplate,
  templateRoute
} from "../lib/templates";

const FORM_KEY = "11111111-1111-4111-8111-111111111111";

function makeField(
  overrides: Record<string, unknown>
): FieldComponent {
  const base: Record<string, unknown> = {
    key: crypto.randomUUID(),
    id: `field-${Math.random().toString(36).slice(2)}`,
    parent: FORM_KEY,
    visible: true,
    margin: 0,
    padding: 0,
    type: "input",
    label: "Field",
    required: false
  };

  const data: Record<string, unknown> = {
    ...base,
    ...overrides
  };

  if (data.type === "input" && data.placeholder === undefined) {
    data.placeholder = "";
  }

  return ComponentSchema.parse(data) as FieldComponent;
}

function makeForm(): ComponentDefinition {
  return ComponentSchema.parse({
    key: FORM_KEY,
    id: "form",
    parent: null,
    visible: true,
    margin: 0,
    padding: 16,
    type: "form",
    direction: "column",
    gap: 12,
    submitLabel: "Submit",
    onSubmit: []
  });
}

function makePage(
  route: string,
  access?: PageDefinition["access"]
): PageDefinition {
  return PageSchema.parse({
    key: crypto.randomUUID(),
    name: "Page",
    route,
    components: [],
    ...(access ? { access } : {})
  });
}

describe("dynamic routes", () => {
  it("matches and fills route parameters", () => {
    expect(matchRoute("/watch/:id", "/watch/42")).toEqual({
      id: "42"
    });
    expect(matchRoute("/watch/:id", "/watch")).toBeNull();
    expect(matchRoute("/watch/:id", "/watch/42/extra")).toBeNull();
    expect(
      matchRoute("/users/:userId/posts/:postId", "/users/7/posts/9")
    ).toEqual({ userId: "7", postId: "9" });
    expect(
      fillRoute("/watch/:id", { id: "a b" })
    ).toBe("/watch/a%20b");
    expect(fillRoute("/watch/:id", {})).toBe("/watch/");
  });

  it("prefers static pages over dynamic patterns", () => {
    const staticPage = makePage("/watch/featured");
    const dynamicPage = makePage("/watch/:id");
    const pages = [dynamicPage, staticPage];

    expect(matchPage(pages, "/watch/featured")?.page).toBe(
      staticPage
    );
    expect(matchPage(pages, "/watch/42")?.params).toEqual({
      id: "42"
    });
    expect(matchPage(pages, "/missing")).toBeNull();
    expect(matchPage(pages, "/other/path")).toBeNull();
  });

  it("rejects malformed dynamic routes", () => {
    expect(RouteSchema.safeParse("/watch/:id").success).toBe(
      true
    );
    expect(RouteSchema.safeParse("/watch/").success).toBe(
      false
    );
    expect(RouteSchema.safeParse("/watch/:id/edit").success).toBe(
      true
    );
  });
});

describe("data resolution and conditions", () => {
  const context = {
    item: { title: "Hello", count: 3, tags: ["a", "b"] },
    routeParams: { id: "42" },
    queryParams: { page: "2" },
    user: { name: "Sam", roles: ["admin"] },
    authenticated: true,
    variables: { total: 10, open: true },
    apis: {
      videos: {
        data: [{ id: 1 }],
        loading: false,
        error: "",
        status: 200,
        success: true
      }
    }
  };

  it("resolves binding paths and interpolation", () => {
    expect(resolvePath("item.title", context)).toBe("Hello");
    expect(resolvePath("route.id", context)).toBe("42");
    expect(resolvePath("query.page", context)).toBe("2");
    expect(resolvePath("currentUser.name", context)).toBe("Sam");
    expect(resolvePath("auth.authenticated", context)).toBe(
      true
    );
    expect(resolvePath("videos.data.0.id", context)).toBe(1);
    expect(resolvePath("total", context)).toBe(10);
    expect(resolvePath("item.missing", context)).toBeUndefined();
    expect(resolvePath("item.tags.5", context)).toBeUndefined();

    expect(
      interpolateData("Video {{item.title}} #{{route.id}}", context)
    ).toBe("Video Hello #42");
    expect(resolveValue("{{item.count}}", context)).toBe(3);
    expect(
      resolveValue("Count: {{item.count}}", context)
    ).toBe("Count: 3");
  });

  it("evaluates visibility conditions", () => {
    expect(
      evaluateCondition(
        { path: "item.title", operator: "equals", value: "hello" },
        context
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        { path: "item.tags", operator: "contains", value: "a" },
        context
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        { path: "total", operator: "greaterThan", value: "9" },
        { variables: { total: 10 } }
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        { path: "open", operator: "isTrue" },
        { variables: { open: true } }
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        { path: "item.missing", operator: "isEmpty" },
        context
      )
    ).toBe(true);
    expect(
      evaluateCondition(
        { path: "auth.authenticated", operator: "isTrue" },
        context
      )
    ).toBe(true);
    expect(evaluateCondition(undefined, context)).toBe(true);
  });
});

describe("page access guards", () => {
  const definition = newDefinition();
  definition.pages = [
    makePage("/"),
    makePage("/login"),
    makePage("/dashboard", { type: "authenticated" }),
    makePage("/signup", { type: "guest" }),
    makePage("/admin", { type: "role", roles: ["admin"] })
  ];
  definition.auth = {
    ...defaultAuthSettings,
    enabled: true
  };

  const base = {
    authenticated: false,
    authLoading: false,
    user: null as Record<string, unknown> | null,
    resolve: {}
  };

  it("allows public pages and checks authenticated pages", () => {
    expect(
      evaluatePageAccess(definition.pages[0], definition, base)
        .allowed
    ).toBe(true);

    expect(
      evaluatePageAccess(definition.pages[2], definition, base)
    ).toMatchObject({ allowed: false, redirect: "/login" });

    expect(
      evaluatePageAccess(definition.pages[2], definition, {
        ...base,
        authLoading: true
      })
    ).toMatchObject({ loading: true, allowed: false });

    expect(
      evaluatePageAccess(definition.pages[2], definition, {
        ...base,
        authenticated: true,
        user: { id: 1 }
      }).allowed
    ).toBe(true);
  });

  it("redirects signed-in users away from guest pages", () => {
    expect(
      evaluatePageAccess(definition.pages[3], definition, {
        ...base,
        authenticated: true
      })
    ).toMatchObject({ allowed: false, redirect: "/" });
  });

  it("checks roles and reports denied when no page exists", () => {
    expect(
      evaluatePageAccess(definition.pages[4], definition, {
        ...base,
        authenticated: true,
        user: { roles: ["admin"] }
      }).allowed
    ).toBe(true);

    const outsider = evaluatePageAccess(
      definition.pages[4],
      definition,
      {
        ...base,
        authenticated: true,
        user: { role: "user" }
      }
    );

    expect(outsider.allowed).toBe(false);
    expect(outsider.denied).toBe(true);
  });
});

describe("form validation", () => {
  it("validates email, required and password rules", () => {
    const email = makeField({
      fieldName: "email",
      inputType: "email",
      required: true
    });

    expect(
      validateFieldValue(email, "", {})
    ).toBe("This field is required.");
    expect(
      validateFieldValue(email, "not-an-email", {})
    ).toBe("Enter a valid email address.");
    expect(
      validateFieldValue(email, "sam@example.com", {})
    ).toBeNull();

    const password = makeField({
      fieldName: "password",
      inputType: "password",
      required: true,
      validation: {
        minLength: 8,
        uppercase: true,
        lowercase: true,
        number: true
      }
    });

    expect(
      validateFieldValue(password, "short", {})
    ).toBe("Use at least 8 characters.");
    expect(
      validateFieldValue(password, "lowercase1", {})
    ).toBe("Add at least one uppercase letter.");
    expect(
      validateFieldValue(password, "Password1", {})
    ).toBeNull();
  });

  it("validates matchField against the other value", () => {
    const confirm = makeField({
      fieldName: "confirm",
      inputType: "password",
      validation: { matchField: "password" }
    });

    expect(
      validateFieldValue(confirm, "secret", {
        password: "different"
      })
    ).toBe("Values do not match.");
    expect(
      validateFieldValue(confirm, "secret", { password: "secret" })
    ).toBeNull();
  });

  it("validates checkbox groups and files", () => {
    const group = makeField({
      type: "checkboxGroup",
      fieldName: "interests",
      options: ["a", "b", "c"],
      required: true,
      validation: { minSelections: 2, maxSelections: 3 }
    });

    expect(validateFieldValue(group, [], {})).toBe(
      "This field is required."
    );
    expect(validateFieldValue(group, ["a"], {})).toBe(
      "Select at least 2 options."
    );
    expect(validateFieldValue(group, ["a", "b"], {})).toBeNull();

    const upload = makeField({
      type: "fileUpload",
      fieldName: "resume",
      kind: "file",
      multiple: false,
      required: true,
      validation: {
        maxFileSizeMb: 1,
        fileTypes: [".pdf"]
      }
    });

    const bigPdf = new File([new Uint8Array(2 * 1024 * 1024)], "cv.pdf", {
      type: "application/pdf"
    });
    const image = new File(["x"], "photo.png", {
      type: "image/png"
    });
    const goodPdf = new File(["x"], "cv.pdf", {
      type: "application/pdf"
    });

    expect(validateFieldValue(upload, [], {})).toBe(
      "This field is required."
    );
    expect(validateFieldValue(upload, [bigPdf], {})).toContain(
      "1 MB or smaller"
    );
    expect(validateFieldValue(upload, [image], {})).toBe(
      "Choose a supported file type."
    );
    expect(validateFieldValue(upload, [goodPdf], {})).toBeNull();
  });

  it("collects fields and reports errors keyed by field name", () => {
    const form = makeForm();
    const email = makeField({
      key: "22222222-2222-4222-8222-222222222222",
      id: "email1",
      fieldName: "email",
      inputType: "email",
      required: true
    });
    const check = makeField({
      key: "33333333-3333-4333-8333-333333333333",
      id: "terms1",
      type: "checkbox",
      fieldName: "terms",
      label: "Accept terms",
      checked: false,
      required: true
    });
    const fields = collectFormFields(
      [form, email, check],
      FORM_KEY
    );

    expect(fields.map((field) => field.id)).toEqual([
      "email1",
      "terms1"
    ]);

    const defaults = defaultFormValues(
      [form, email, check],
      FORM_KEY
    );
    expect(defaults).toEqual({ email: "", terms: false });

    const errors = validateFields(fields, {
      email: "bad",
      terms: false
    });

    expect(Object.keys(errors).sort()).toEqual([
      "email",
      "terms"
    ]);
  });
});

describe("form request body builder", () => {
  const fields = [
    makeField({
      fieldName: "email",
      inputType: "email",
      required: true
    }),
    makeField({
      fieldName: "password",
      inputType: "password",
      required: true
    }),
    makeField({
      fieldName: "age",
      inputType: "number"
    }),
    makeField({
      fieldName: "newsletter",
      type: "checkbox",
      label: "Newsletter",
      checked: false,
      required: false
    }),
    makeField({
      fieldName: "city"
    })
  ];

  const values = {
    email: "sam@example.com",
    password: "supersecret",
    age: "21",
    newsletter: false,
    city: "Paris"
  };

  it("builds nested JSON and masks passwords in the preview", () => {
    const body = buildFormBody({
      fields,
      values,
      mappings: [
        { key: "address.city", source: "city", type: "string" },
        { key: "age", source: "age", type: "number" },
        {
          key: "newsletter",
          source: "newsletter",
          type: "boolean"
        }
      ]
    });

    expect(body.json).toEqual({
      address: { city: "Paris" },
      age: 21,
      newsletter: false,
      email: "sam@example.com",
      password: "supersecret"
    });

    const preview = maskPreviewJson(body);
    expect(preview).toEqual({
      address: { city: "Paris" },
      age: 21,
      newsletter: false,
      email: "sam@example.com",
      password: "********"
    });

    expect(JSON.stringify(preview)).not.toContain(
      "supersecret"
    );
  });

  it("builds URL-encoded bodies with flattened keys", () => {
    const body = buildFormBody({
      fields,
      values,
      format: "urlencoded",
      mappings: [
        { key: "address.city", source: "city", type: "string" }
      ]
    });

    const encoded = body.urlencoded!;
    expect(encoded.get("address.city")).toBe("Paris");
    expect(encoded.get("email")).toBe("sam@example.com");
    expect(encoded.get("age")).toBe("21");
    expect(encoded.get("newsletter")).toBe("false");
  });

  it("builds multipart bodies with files", () => {
    const upload = makeField({
      fieldName: "avatar",
      type: "fileUpload",
      kind: "image",
      multiple: false,
      required: false
    });
    const file = new File(["data"], "me.png", {
      type: "image/png"
    });

    const body = buildFormBody({
      fields: [...fields, upload],
      values: { ...values, avatar: [file] },
      format: "multipart"
    });

    expect(body.format).toBe("multipart");
    expect(body.formData).toBeInstanceOf(FormData);
    expect(body.formData!.get("email")).toBe("sam@example.com");
    expect(body.formData!.get("avatar")).toBeInstanceOf(File);
  });
});

describe("templates and reusable library schema", () => {
  it("instantiates templates with unique component IDs", () => {
    const login = builtInTemplates.find(
      (template) => template.id === "login"
    )!;
    expect(login).toBeDefined();
    expect(templateRoute(login)).toBe("/login");

    const existing: ApiConfig[] = login.build().apis.map(
      (api) => ({
        ...api,
        key: `${api.key}-existing`
      })
    );

    const applied = instantiateTemplate(login, [], []);
    expect(applied.components.length).toBeGreaterThan(0);
    expect(applied.newApis.length).toBe(login.build().apis.length);

    const ids = applied.components.map(
      (component) => component.id
    );
    expect(new Set(ids).size).toBe(ids.length);

    // Applying again to the same page yields unique IDs.
    const second = instantiateTemplate(
      login,
      applied.components,
      []
    );
    const allIds = [
      ...ids,
      ...second.components.map((component) => component.id)
    ];
    expect(new Set(allIds).size).toBe(allIds.length);

    // Existing APIs with the same name are reused.
    const reused = instantiateTemplate(login, [], existing);
    expect(reused.newApis).toHaveLength(0);

    const definition = newDefinition();
    definition.pages = [newPage("Home", "/")];
    const page = newPage("Login", "/login");
    page.components = applied.components;
    definition.pages.push(page);
    definition.apis = applied.newApis;

    const parsed = DefinitionSchema.safeParse(definition);
    expect(parsed.success).toBe(true);
  });

  it("every built-in template produces a valid page", () => {
    for (const template of builtInTemplates) {
      const applied = instantiateTemplate(template, [], []);
      const page = newPage(template.name, "slug" in template ? "/" : "/");
      page.components = applied.components;

      const parsed = PageSchema.safeParse(page);

      if (!parsed.success) {
        throw new Error(
          `${template.id}: ${JSON.stringify(
            parsed.error.issues.slice(0, 3)
          )}`
        );
      }

      expect(parsed.success).toBe(true);
    }
  });
});
