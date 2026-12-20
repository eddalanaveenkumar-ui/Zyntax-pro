"use client";

import {
  createContext,
  useContext,
  type ReactNode
} from "react";

import {
  resolvePath,
  type ApiState,
  type ResolveContext
} from "./data";

import type { Workflow } from "./model";

export interface FormSubmitPayload {
  format: "json" | "multipart" | "urlencoded";
  body: unknown;
  values: Record<string, unknown>;
  fields: Array<{
    name: string;
    type: "string" | "number" | "boolean" | "array";
  }>;
}

export interface RuntimeValue {
  variables: Record<string, unknown>;
  apis: Record<string, ApiState>;
  user: Record<string, unknown> | null;
  authenticated: boolean;
  authLoading: boolean;
  routeParams: Record<string, string>;
  queryParams: Record<string, string>;
  item?: unknown;
  itemIndex?: number;
  resolve: (path: string) => unknown;
  interpolate: (value: string) => string;
  runWorkflow: (
    workflow: Workflow,
    payload?: FormSubmitPayload
  ) => Promise<boolean> | boolean;
  navigate: (
    route: string,
    params?: Record<string, string>
  ) => void;
  retryApi: (apiKeyOrName: string) => void;
  setVariable: (name: string, value: unknown) => void;
}

export const RuntimeContext =
  createContext<RuntimeValue | null>(null);

export function useRuntime(): RuntimeValue | null {
  return useContext(RuntimeContext);
}

export function buildResolveContext(
  runtime: RuntimeValue,
  item?: unknown,
  itemIndex?: number
): ResolveContext {
  return {
    variables: runtime.variables,
    apis: runtime.apis,
    user: runtime.user,
    authenticated: runtime.authenticated,
    routeParams: runtime.routeParams,
    queryParams: runtime.queryParams,
    item: item !== undefined ? item : runtime.item,
    itemIndex:
      itemIndex !== undefined
        ? itemIndex
        : runtime.itemIndex
  };
}

/*
 * Supply the current repeater item to the subtree. All other
 * runtime methods (navigation, actions, variables) stay shared.
 */
export function RuntimeScope({
  item,
  index,
  children
}: {
  item: unknown;
  index: number;
  children: ReactNode;
}) {
  const parent = useContext(RuntimeContext);

  if (!parent) return <>{children}</>;

  const value: RuntimeValue = {
    ...parent,
    item,
    itemIndex: index,
    resolve: (path) =>
      resolvePath(
        path,
        buildResolveContext(parent, item, index)
      ),
    interpolate: (text) =>
      text.replace(
        /\{\{([A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z0-9_]+)*)\}\}/g,
        (_, path: string) => {
          const resolved = resolvePath(
            path,
            buildResolveContext(parent, item, index)
          );

          if (resolved === null || resolved === undefined) {
            return "";
          }

          if (typeof resolved === "string") return resolved;

          if (
            typeof resolved === "number" ||
            typeof resolved === "boolean"
          ) {
            return String(resolved);
          }

          try {
            return JSON.stringify(resolved);
          } catch {
            return "";
          }
        }
      )
  };

  return (
    <RuntimeContext.Provider value={value}>
      {children}
    </RuntimeContext.Provider>
  );
}
