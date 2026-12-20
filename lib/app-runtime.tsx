"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";

import {
  apiByKey,
  buildApiHeaders,
  buildApiUrl,
  fillActionRoute,
  interpolateData,
  isValidExternalUrl,
  resolvePath,
  type ApiState,
  type ResolveContext
} from "./data";

import {
  fillRoute,
  matchPage,
  type ApiConfig,
  type AppDefinition,
  type Workflow
} from "./model";

import type {
  FormSubmitPayload,
  RuntimeValue
} from "./runtime-context";

export interface AppRuntimeOptions {
  definition: AppDefinition;
  route: string;
  routeParams: Record<string, string>;
  queryParams: Record<string, string>;
  navigate: (route: string) => void;
  navigateBack?: () => void;
  onNotify: (message: string) => void;
  onError: (message: string) => void;
}

export interface AppRuntimeState {
  value: RuntimeValue;
  authLoading: boolean;
  authenticated: boolean;
  user: Record<string, unknown> | null;
}

function emptyApiState(): ApiState {
  return {
    data: null,
    loading: false,
    error: "",
    status: null,
    success: false
  };
}

function parseInitialValue(value: string): unknown {
  if (/^-?\d+(\.\d+)?$/.test(value)) return Number(value);
  if (value === "true") return true;
  if (value === "false") return false;
  return value;
}

function initialVariables(
  definition: AppDefinition
): Record<string, unknown> {
  const result: Record<string, unknown> = {};

  for (const variable of definition.variables ?? []) {
    result[variable.name] = parseInitialValue(
      variable.initialValue
    );
  }

  return result;
}

function extractUser(
  data: unknown
): Record<string, unknown> | null {
  if (!data || typeof data !== "object") return null;

  if (Array.isArray(data)) return null;

  const record = data as Record<string, unknown>;

  if (
    record.user &&
    typeof record.user === "object" &&
    !Array.isArray(record.user)
  ) {
    return record.user as Record<string, unknown>;
  }

  if (
    record.data &&
    typeof record.data === "object" &&
    !Array.isArray(record.data)
  ) {
    const inner = record.data as Record<string, unknown>;

    if (
      inner.user &&
      typeof inner.user === "object" &&
      !Array.isArray(inner.user)
    ) {
      return inner.user as Record<string, unknown>;
    }
  }

  return record;
}

function extractToken(data: unknown): string | null {
  if (!data || typeof data !== "object") return null;

  const record = data as Record<string, unknown>;

  const direct =
    record.token ??
    record.accessToken ??
    record.access_token ??
    (record.data && typeof record.data === "object"
      ? (record.data as Record<string, unknown>).token ??
        (record.data as Record<string, unknown>)
          .accessToken ??
        (record.data as Record<string, unknown>).access_token
      : undefined);

  return typeof direct === "string" && direct.length > 0
    ? direct
    : null;
}

function errorFromBody(
  data: unknown,
  status: number
): string {
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    const candidate =
      record.message ?? record.error ?? record.detail;

    if (typeof candidate === "string" && candidate.trim()) {
      return candidate.trim();
    }
  }

  if (status === 401) return "Unauthorized. Please sign in.";
  if (status === 403) return "You do not have permission.";

  return `Request failed with status ${status}.`;
}

export function useAppRuntime(
  options: AppRuntimeOptions
): AppRuntimeState {
  const definitionRef = useRef(options.definition);
  const routeRef = useRef(options.route);
  const routeParamsRef = useRef(options.routeParams);
  const queryParamsRef = useRef(options.queryParams);
  const optionsRef = useRef(options);
  const mountedRef = useRef(true);

  definitionRef.current = options.definition;
  routeRef.current = options.route;
  routeParamsRef.current = options.routeParams;
  queryParamsRef.current = options.queryParams;
  optionsRef.current = options;

  const [variables, setVariablesState] = useState<
    Record<string, unknown>
  >(() => initialVariables(options.definition));
  const [apiStates, setApiStates] = useState<
    Record<string, ApiState>
  >({});
  const [user, setUserState] = useState<
    Record<string, unknown> | null
  >(null);
  const [authenticated, setAuthenticatedState] =
    useState(false);
  const [authLoading, setAuthLoading] = useState(() => {
    const auth = options.definition.auth;
    return Boolean(
      auth?.enabled &&
        auth.sessionType !== "none" &&
        auth.currentUserApiKey
    );
  });

  const variablesRef = useRef(variables);
  const apiStatesRef = useRef(apiStates);
  const userRef = useRef(user);
  const authenticatedRef = useRef(authenticated);
  const tokenRef = useRef<string | null>(null);
  const sequenceRef = useRef<Record<string, number>>({});
  const controllersRef = useRef<
    Record<string, AbortController>
  >({});

  function setVariables(
    next: Record<string, unknown>
  ) {
    variablesRef.current = next;
    if (mountedRef.current) setVariablesState(next);
  }

  function setUser(next: Record<string, unknown> | null) {
    userRef.current = next;
    if (mountedRef.current) setUserState(next);
  }

  function setAuthenticated(next: boolean) {
    authenticatedRef.current = next;
    if (mountedRef.current) setAuthenticatedState(next);
  }

  function commitApiState(apiKey: string, state: ApiState) {
    apiStatesRef.current = {
      ...apiStatesRef.current,
      [apiKey]: state
    };

    if (mountedRef.current) {
      setApiStates(apiStatesRef.current);
    }
  }

  function namedApis(): Record<string, ApiState> {
    const result: Record<string, ApiState> = {};

    for (const api of definitionRef.current.apis ?? []) {
      result[api.name] =
        apiStatesRef.current[api.key] ?? emptyApiState();
    }

    return result;
  }

  function buildContext(
    item?: unknown,
    itemIndex?: number
  ): ResolveContext {
    return {
      variables: variablesRef.current,
      apis: namedApis(),
      user: userRef.current,
      authenticated: authenticatedRef.current,
      routeParams: routeParamsRef.current,
      queryParams: queryParamsRef.current,
      item,
      itemIndex
    };
  }

  async function refreshUser(): Promise<void> {
    const auth = definitionRef.current.auth;

    if (!auth?.enabled || !auth.currentUserApiKey) {
      if (mountedRef.current) setAuthLoading(false);
      return;
    }

    if (mountedRef.current) setAuthLoading(true);

    try {
      const api = apiByKey(
        definitionRef.current,
        auth.currentUserApiKey
      );

      if (!api) {
        setUser(null);
        setAuthenticated(false);
        return;
      }

      const state = await performApi(api);

      if (state.success) {
        const nextUser = extractUser(state.data);
        setUser(nextUser);
        setAuthenticated(Boolean(nextUser));
      } else {
        setUser(null);
        setAuthenticated(false);
      }
    } finally {
      if (mountedRef.current) setAuthLoading(false);
    }
  }

  async function performApi(
    api: ApiConfig,
    request: {
      body?: unknown;
      format?: "json" | "multipart" | "urlencoded";
    } = {}
  ): Promise<ApiState> {
    const definition = definitionRef.current;
    const context = buildContext();
    const url = buildApiUrl(api, context);
    const headers = buildApiHeaders(
      api,
      context,
      tokenRef.current
    );

    const sequence =
      (sequenceRef.current[api.key] ?? 0) + 1;
    sequenceRef.current[api.key] = sequence;

    const previous = apiStatesRef.current[api.key];

    controllersRef.current[api.key]?.abort();

    const controller = new AbortController();
    controllersRef.current[api.key] = controller;

    commitApiState(api.key, {
      data: previous?.data ?? null,
      loading: true,
      error: "",
      status: previous?.status ?? null,
      success: previous?.success ?? false
    });

    const timer = setTimeout(
      () => controller.abort(),
      api.timeoutMs
    );

    const method = api.method.toUpperCase();
    const allowsBody =
      method !== "GET" && method !== "HEAD";

    let body: BodyInit | undefined;

    if (allowsBody) {
      if (request.body instanceof FormData) {
        body = request.body;
      } else if (request.body instanceof URLSearchParams) {
        body = request.body;
        headers["Content-Type"] ??=
          "application/x-www-form-urlencoded";
      } else if (
        request.body !== undefined &&
        request.body !== null
      ) {
        headers["Content-Type"] ??= "application/json";
        body =
          typeof request.body === "string"
            ? request.body
            : JSON.stringify(request.body);
      } else if (api.body && api.body.trim()) {
        headers["Content-Type"] ??= "application/json";

        try {
          body = JSON.stringify(JSON.parse(api.body));
        } catch {
          body = api.body;
        }
      }
    }

    const usesCookies =
      api.authentication === "cookie" ||
      (api.authentication !== "bearer" &&
        definition.auth?.enabled &&
        definition.auth.sessionType === "cookie");

    let nextState: ApiState;

    try {
      const response = await fetch(url, {
        method,
        headers,
        body,
        credentials: usesCookies ? "include" : "same-origin",
        signal: controller.signal
      });

      const text = await response.text();
      let data: unknown = null;

      if (text) {
        const contentType =
          response.headers.get("content-type") ?? "";

        if (
          contentType.includes("json") ||
          /^[\[{]/.test(text.trim())
        ) {
          try {
            data = JSON.parse(text);
          } catch {
            data = text;
          }
        } else {
          data = text;
        }
      }

      nextState = response.ok
        ? {
            data,
            loading: false,
            error: "",
            status: response.status,
            success: true
          }
        : {
            data,
            loading: false,
            error: errorFromBody(data, response.status),
            status: response.status,
            success: false
          };
    } catch (error) {
      const aborted =
        error instanceof Error &&
        error.name === "AbortError";

      nextState = {
        data: previous?.data ?? null,
        loading: false,
        error: aborted
          ? "The request timed out or was cancelled."
          : "Network error. Check the API URL and CORS settings.",
        status: null,
        success: false
      };
    } finally {
      clearTimeout(timer);
    }

    // Ignore stale responses from older requests.
    if (sequenceRef.current[api.key] !== sequence) {
      return nextState;
    }

    commitApiState(api.key, nextState);

    const auth = definitionRef.current.auth;

    if (nextState.success && auth?.enabled) {
      if (api.key === auth.loginApiKey) {
        const token = extractToken(nextState.data);

        if (token) tokenRef.current = token;

        const nextUser = extractUser(nextState.data);

        if (nextUser) {
          setUser(nextUser);
          setAuthenticated(true);
        } else if (auth.currentUserApiKey) {
          void refreshUser();
        }
      }
    }

    return nextState;
  }

  function runActionApi(apiKeyOrName: string): ApiConfig | undefined {
    const definition = definitionRef.current;

    return (
      apiByKey(definition, apiKeyOrName) ??
      (definition.apis ?? []).find(
        (api) => api.name === apiKeyOrName
      )
    );
  }

  function setVariable(name: string, value: unknown) {
    setVariables({
      ...variablesRef.current,
      [name]: value
    });
  }

  function navigate(
    route: string,
    params?: Record<string, string>
  ) {
    const context = buildContext();

    const target = params
      ? fillActionRoute(route, params, context)
      : interpolateData(route, context);

    optionsRef.current.navigate(target);
  }

  async function runWorkflow(
    workflow: Workflow,
    payload?: FormSubmitPayload
  ): Promise<boolean> {
    const definition = definitionRef.current;

    for (const action of workflow) {
      const context = buildContext();

      switch (action.type) {
        case "setVariable":
          setVariable(
            action.name,
            interpolateData(action.value, context)
          );
          break;

        case "notify":
          optionsRef.current.onNotify(
            interpolateData(action.message, context)
          );
          break;

        case "toggleVariable":
          setVariable(
            action.name,
            !variablesRef.current[action.name]
          );
          break;

        case "incrementVariable":
        case "decrementVariable": {
          const current = Number(
            variablesRef.current[action.name] ?? 0
          );
          const step = action.by ?? 1;

          setVariable(
            action.name,
            action.type === "incrementVariable"
              ? current + step
              : current - step
          );
          break;
        }

        case "navigate": {
          const target = action.params
            ? fillActionRoute(
                action.route,
                action.params,
                context
              )
            : interpolateData(action.route, context);

          if (!matchPage(definition.pages, target)) {
            optionsRef.current.onError(
              `Page not found: ${target}`
            );
            return false;
          }

          optionsRef.current.navigate(target);
          return true;
        }

        case "navigateBack":
          if (optionsRef.current.navigateBack) {
            optionsRef.current.navigateBack();
          } else if (typeof window !== "undefined") {
            window.history.back();
          }
          return true;

        case "openUrl": {
          const url = interpolateData(
            action.url,
            context
          );

          if (!isValidExternalUrl(url)) {
            optionsRef.current.onError(
              "Invalid external URL."
            );
            return false;
          }

          if (typeof window !== "undefined") {
            if (action.newTab) {
              window.open(
                url,
                "_blank",
                "noopener,noreferrer"
              );
            } else {
              window.location.assign(url);
            }
          }
          break;
        }

        case "callApi": {
          const api = apiByKey(definition, action.apiId);

          if (!api) {
            optionsRef.current.onError(
              "The selected API no longer exists."
            );
            return false;
          }

          let body: unknown = undefined;
          let format: "json" | "multipart" | "urlencoded" =
            "json";

          if (action.bodyFromForm && payload) {
            body = payload.body;
            format = payload.format;
          }

          const state = await performApi(api, {
            body,
            format
          });

          if (!state.success && !action.continueOnError) {
            optionsRef.current.onError(
              state.error || "The request failed."
            );
            return false;
          }
          break;
        }

        case "refreshApi": {
          const api = apiByKey(definition, action.apiId);

          if (api) await performApi(api);
          break;
        }

        case "loadCurrentUser":
          await refreshUser();
          break;

        case "scrollTo": {
          const target = interpolateData(
            action.target,
            context
          );

          if (typeof document !== "undefined") {
            try {
              document
                .querySelector(target)
                ?.scrollIntoView({ behavior: "smooth" });
            } catch {
              // Ignore invalid selectors.
            }
          }
          break;
        }

        case "logout": {
          const auth = definition.auth;

          if (auth?.logoutApiKey) {
            const api = apiByKey(
              definition,
              auth.logoutApiKey
            );

            if (api) await performApi(api);
          }

          tokenRef.current = null;
          setUser(null);
          setAuthenticated(false);

          const target =
            auth?.afterLogout ?? auth?.loginPage ?? "/login";

          if (matchPage(definition.pages, target)) {
            optionsRef.current.navigate(target);
            return true;
          }
          break;
        }
      }
    }

    return true;
  }

  // Initial session check.
  useEffect(() => {
    mountedRef.current = true;

    const auth = definitionRef.current.auth;

    if (
      auth?.enabled &&
      auth.sessionType !== "none" &&
      auth.currentUserApiKey
    ) {
      void refreshUser();
    } else if (mountedRef.current) {
      setAuthLoading(false);
    }

    return () => {
      mountedRef.current = false;

      for (const controller of Object.values(
        controllersRef.current
      )) {
        controller.abort();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const querySignature = JSON.stringify(options.queryParams);

  // Page load: reset page state and run page load APIs.
  useEffect(() => {
    setVariables(
      initialVariables(definitionRef.current)
    );

    apiStatesRef.current = {};
    setApiStates({});

    const apis = (definitionRef.current.apis ?? []).filter(
      (api) => api.trigger === "pageLoad"
    );

    for (const api of apis) {
      void performApi(api);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [options.route, querySignature]);

  // Value change APIs run with a short debounce.
  useEffect(() => {
    const apis = (definitionRef.current.apis ?? []).filter(
      (api) => api.trigger === "valueChange"
    );

    if (apis.length === 0) return;

    const timer = setTimeout(() => {
      for (const api of apis) {
        void performApi(api);
      }
    }, 350);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variables]);

  const named = useMemo<Record<string, ApiState>>(() => {
    const result: Record<string, ApiState> = {};

    for (const api of options.definition.apis ?? []) {
      result[api.name] =
        apiStates[api.key] ?? emptyApiState();
    }

    return result;
  }, [apiStates, options.definition.apis]);

  const value: RuntimeValue = {
    variables,
    apis: named,
    user,
    authenticated,
    authLoading,
    routeParams: options.routeParams,
    queryParams: options.queryParams,
    resolve: (path) => resolvePath(path, buildContext()),
    interpolate: (text) =>
      interpolateData(text, buildContext()),
    runWorkflow,
    navigate,
    retryApi: (apiKeyOrName) => {
      const api = runActionApi(apiKeyOrName);

      if (api) void performApi(api);
    },
    setVariable
  };

  return {
    value,
    authLoading,
    authenticated,
    user
  };
}

export function fillRouteForNavigation(
  route: string,
  params: Record<string, string>
): string {
  return fillRoute(route, params);
}
