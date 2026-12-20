import {
  fillRoute,
  matchPage,
  type ApiConfig,
  type AppDefinition,
  type ComponentDefinition,
  type Condition,
  type PageDefinition
} from "./model";

export interface ApiState {
  data: unknown;
  loading: boolean;
  error: string;
  status: number | null;
  success: boolean;
}

export interface ResolveContext {
  variables?: Record<string, unknown>;
  apis?: Record<string, ApiState>;
  user?: Record<string, unknown> | null;
  authenticated?: boolean;
  routeParams?: Record<string, string>;
  queryParams?: Record<string, string>;
  item?: unknown;
  itemIndex?: number;
  templateProps?: Record<string, unknown>;
}

export function getPath(source: unknown, path: string): unknown {
  if (!path) return source;

  let current: unknown = source;

  for (const part of path.split(".")) {
    if (current === null || current === undefined) {
      return undefined;
    }

    if (Array.isArray(current)) {
      const index = Number(part);

      if (!Number.isInteger(index) || index < 0) {
        return undefined;
      }

      current = current[index];
      continue;
    }

    if (typeof current !== "object") {
      return undefined;
    }

    const record = current as Record<string, unknown>;

    if (!Object.prototype.hasOwnProperty.call(record, part)) {
      return undefined;
    }

    current = record[part];
  }

  return current;
}

export function resolvePath(
  path: string,
  context: ResolveContext
): unknown {
  if (!path) return undefined;

  const [root, ...rest] = path.split(".");
  let base: unknown;

  switch (root) {
    case "item":
      base = context.item;
      break;

    case "route":
      base = context.routeParams ?? {};
      break;

    case "query":
      base = context.queryParams ?? {};
      break;

    case "currentUser":
    case "user":
      base = context.user ?? null;
      break;

    case "auth":
      base = {
        authenticated: Boolean(context.authenticated),
        isAuthenticated: Boolean(context.authenticated),
        user: context.user ?? null
      };
      break;

    case "props":
    case "template":
      base = context.templateProps ?? {};
      break;

    default:
      if (
        context.apis &&
        Object.prototype.hasOwnProperty.call(context.apis, root)
      ) {
        base = context.apis[root];
      } else if (
        context.variables &&
        Object.prototype.hasOwnProperty.call(context.variables, root)
      ) {
        base = context.variables[root];
      } else {
        base = undefined;
      }
  }

  return getPath(base, rest.join("."));
}

export function valueToString(value: unknown): string {
  if (value === null || value === undefined) return "";

  if (typeof value === "string") return value;

  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  if (Array.isArray(value)) {
    return value
      .map((item) => valueToString(item))
      .join(", ");
  }

  try {
    return JSON.stringify(value);
  } catch {
    return "";
  }
}

const MUSTACHE = /\{\{([A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z0-9_]+)*)\}\}/g;
const WHOLE_MUSTACHE =
  /^\{\{([A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z0-9_]+)*)\}\}$/;

export function interpolateData(
  value: string,
  context: ResolveContext
): string {
  return value.replace(MUSTACHE, (_, path: string) =>
    valueToString(resolvePath(path, context))
  );
}

/*
 * Resolve a value that may be one binding token. A single token
 * keeps its raw type (array, number, boolean). Mixed text is
 * interpolated as a string.
 */
export function resolveValue(
  value: string,
  context: ResolveContext
): unknown {
  const whole = WHOLE_MUSTACHE.exec(value);

  if (whole) {
    return resolvePath(whole[1], context);
  }

  if (!value.includes("{{")) return value;

  return interpolateData(value, context);
}

export function componentBindingPath(
  component: ComponentDefinition,
  property: string
): string | undefined {
  const bindings = (
    component as { bindings?: Record<string, string> }
  ).bindings;

  return bindings?.[property];
}

export function resolveProp(
  component: ComponentDefinition,
  property: string,
  fallback: unknown,
  context: ResolveContext
): unknown {
  const path = componentBindingPath(component, property);

  if (!path) return fallback;

  const value = resolvePath(path, context);

  return value === undefined || value === null
    ? fallback
    : value;
}

export function evaluateCondition(
  condition: Condition | undefined | null,
  context: ResolveContext
): boolean {
  if (!condition) return true;

  const actual = resolvePath(condition.path, context);
  const expected = condition.value ?? "";

  switch (condition.operator) {
    case "exists":
      return actual !== undefined && actual !== null;

    case "isEmpty":
      return (
        actual === undefined ||
        actual === null ||
        actual === "" ||
        (Array.isArray(actual) && actual.length === 0)
      );

    case "isNotEmpty":
      return !evaluateCondition(
        { ...condition, operator: "isEmpty" },
        context
      );

    case "isTrue":
      return actual === true || actual === "true";

    case "isFalse":
      return actual === false || actual === "false";

    case "equals":
      return (
        valueToString(actual).toLowerCase() ===
        expected.toLowerCase()
      );

    case "notEquals":
      return (
        valueToString(actual).toLowerCase() !==
        expected.toLowerCase()
      );

    case "contains":
      if (Array.isArray(actual)) {
        return actual.some(
          (item) =>
            valueToString(item).toLowerCase() ===
            expected.toLowerCase()
        );
      }

      return valueToString(actual)
        .toLowerCase()
        .includes(expected.toLowerCase());

    case "greaterThan":
    case "lessThan": {
      const left = Number(actual);
      const right = Number(expected);

      if (Number.isNaN(left) || Number.isNaN(right)) {
        return false;
      }

      return condition.operator === "greaterThan"
        ? left > right
        : left < right;
    }
  }
}

export function apiByName(
  definition: AppDefinition,
  name: string
): ApiConfig | undefined {
  return (definition.apis ?? []).find(
    (api) => api.name === name
  );
}

export function apiByKey(
  definition: AppDefinition,
  key: string | null | undefined
): ApiConfig | undefined {
  if (!key) return undefined;

  return (definition.apis ?? []).find((api) => api.key === key);
}

export function buildApiUrl(
  api: ApiConfig,
  context: ResolveContext,
  overrideQuery?: Record<string, string>
): string {
  let url = interpolateData(api.url, context);

  const params: Array<[string, string]> = [];

  for (const entry of api.query ?? []) {
    params.push([
      entry.key,
      interpolateData(entry.value, context)
    ]);
  }

  for (const [key, value] of Object.entries(
    overrideQuery ?? {}
  )) {
    params.push([key, value]);
  }

  if (params.length > 0) {
    const separator = url.includes("?") ? "&" : "?";
    const search = new URLSearchParams();

    for (const [key, value] of params) {
      search.append(key, value);
    }

    url += separator + search.toString();
  }

  return url;
}

export function buildApiHeaders(
  api: ApiConfig,
  context: ResolveContext,
  token?: string | null
): Record<string, string> {
  const headers: Record<string, string> = {};

  for (const entry of api.headers ?? []) {
    headers[entry.key] = interpolateData(entry.value, context);
  }

  if (api.authentication === "bearer" && token) {
    headers.Authorization = `Bearer ${token}`;
  }

  return headers;
}

export function isValidExternalUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return ["http:", "https:", "mailto:", "tel:"].includes(
      url.protocol
    );
  } catch {
    return false;
  }
}

export function fillActionRoute(
  route: string,
  params: Record<string, string> | undefined,
  context: ResolveContext
): string {
  if (!params) return route;

  const filled: Record<string, string> = {};

  for (const [key, value] of Object.entries(params)) {
    filled[key] = interpolateData(value, context);
  }

  return fillRoute(route, filled);
}

export interface PageGuardResult {
  loading: boolean;
  allowed: boolean;
  redirect: string;
  denied: boolean;
}

export function evaluatePageAccess(
  page: PageDefinition,
  definition: AppDefinition,
  context: {
    authenticated: boolean;
    authLoading: boolean;
    user: Record<string, unknown> | null;
    resolve: ResolveContext;
  }
): PageGuardResult {
  const allow = (): PageGuardResult => ({
    loading: false,
    allowed: true,
    redirect: "",
    denied: false
  });

  const deny = (redirect: string): PageGuardResult => {
    if (redirect && matchPage(definition.pages, redirect)) {
      return {
        loading: false,
        allowed: false,
        redirect,
        denied: false
      };
    }

    return {
      loading: false,
      allowed: false,
      redirect: "",
      denied: true
    };
  };

  const access = page.access;

  if (!access || access.type === "public") {
    return allow();
  }

  const auth = definition.auth;

  if (context.authLoading || (auth?.enabled && context.authLoading)) {
    return {
      loading: true,
      allowed: false,
      redirect: "",
      denied: false
    };
  }

  const loginRoute =
    access.redirectTo ?? auth?.loginPage ?? "/login";

  switch (access.type) {
    case "guest":
      return context.authenticated
        ? deny(auth?.afterLogin ?? "/")
        : allow();

    case "authenticated":
      return context.authenticated ? allow() : deny(loginRoute);

    case "role": {
      if (!context.authenticated) return deny(loginRoute);

      const role = valueToString(
        context.user?.role ?? context.user?.roles
      );
      const roles = access.roles ?? [];
      const userRoles = Array.isArray(context.user?.roles)
        ? (context.user!.roles as unknown[]).map((item) =>
            valueToString(item)
          )
        : role
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean);

      return roles.length === 0 ||
        roles.some((item) => userRoles.includes(item))
        ? allow()
        : deny(
            auth?.unauthorizedPage ?? access.redirectTo ?? "/403"
          );
    }

    case "conditional":
      return evaluateCondition(access.condition, context.resolve)
        ? allow()
        : deny(loginRoute);
  }
}
