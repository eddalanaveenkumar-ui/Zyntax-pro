"use client";

import {
  conditionOperators,
  type Condition
} from "@/lib/model";

interface Props {
  condition?: Condition;
  onChange: (condition: Condition | undefined) => void;
  title?: string;
  paths?: string[];
}

const unaryOperators = new Set([
  "isEmpty",
  "isNotEmpty",
  "isTrue",
  "isFalse",
  "exists"
]);

const operatorLabels: Record<
  (typeof conditionOperators)[number],
  string
> = {
  equals: "Equals",
  notEquals: "Not equals",
  contains: "Contains",
  greaterThan: "Greater than",
  lessThan: "Less than",
  isEmpty: "Is empty",
  isNotEmpty: "Is not empty",
  isTrue: "Is true",
  isFalse: "Is false",
  exists: "Exists"
};

export default function ConditionEditor({
  condition,
  onChange,
  title = "Visibility",
  paths = []
}: Props) {
  const listId = `condition-paths-${title.replace(/\s/g, "-")}`;

  return (
    <section className="space-y-3 rounded-xl border bg-white p-4">
      <h3 className="text-sm font-semibold">{title}</h3>

      {!condition ? (
        <button
          type="button"
          className="btn-secondary w-full"
          onClick={() =>
            onChange({
              path: paths[0] ?? "currentUser.role",
              operator: "equals",
              value: ""
            })
          }
        >
          + Add condition
        </button>
      ) : (
        <>
          <p className="text-xs text-slate-500">
            Show only when this condition is true.
          </p>

          <label className="property">
            Data path

            <input
              className="field"
              list={listId}
              placeholder="e.g. currentUser.role"
              value={condition.path}
              onChange={(event) =>
                onChange({
                  ...condition,
                  path: event.target.value
                })
              }
            />

            <datalist id={listId}>
              {paths.map((path) => (
                <option key={path} value={path} />
              ))}
            </datalist>
          </label>

          <label className="property">
            Operator

            <select
              className="field"
              value={condition.operator}
              onChange={(event) =>
                onChange({
                  ...condition,
                  operator: event.target
                    .value as Condition["operator"]
                })
              }
            >
              {conditionOperators.map((operator) => (
                <option key={operator} value={operator}>
                  {operatorLabels[operator]}
                </option>
              ))}
            </select>
          </label>

          {!unaryOperators.has(condition.operator) && (
            <label className="property">
              Value

              <input
                className="field"
                value={condition.value ?? ""}
                placeholder="Compare value"
                onChange={(event) =>
                  onChange({
                    ...condition,
                    value: event.target.value
                  })
                }
              />
            </label>
          )}

          <button
            type="button"
            className="btn-danger w-full"
            onClick={() => onChange(undefined)}
          >
            Remove condition
          </button>
        </>
      )}
    </section>
  );
}
