import {
  WorkflowSchema,
  type Workflow
} from "./model";

export type Variables = Record<string, string>;

export interface RuntimeResult {
  route: string;
  variables: Variables;
  notifications: string[];
  error: string | null;
}

export function interpolate(
  value: string,
  variables: Variables
): string {
  return value.replace(
    /\{\{([A-Za-z][A-Za-z0-9_]{0,63})\}\}/g,
    (_, name: string) =>
      Object.prototype.hasOwnProperty.call(variables, name)
        ? variables[name]
        : ""
  );
}

export function executeWorkflow(
  workflow: Workflow,
  currentRoute: string,
  currentVariables: Variables,
  availableRoutes: readonly string[]
): RuntimeResult {
  const actions = WorkflowSchema.parse(workflow);

  const result: RuntimeResult = {
    route: currentRoute,
    variables: { ...currentVariables },
    notifications: [],
    error: null
  };

  for (const action of actions) {
    switch (action.type) {
      case "setVariable":
        result.variables = {
          ...result.variables,
          [action.name]: action.value
        };
        break;

      case "notify":
        result.notifications.push(
          interpolate(action.message, result.variables)
        );
        break;

      case "navigate":
        if (!availableRoutes.includes(action.route)) {
          result.error = `Page not found: ${action.route}`;
          return result;
        }

        result.route = action.route;
        result.variables = {};

        // Navigation terminates the current page's workflow.
        return result;
    }
  }

  return result;
}
