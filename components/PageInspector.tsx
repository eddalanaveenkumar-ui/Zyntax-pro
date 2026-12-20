"use client";

import type {
  PageAccess,
  PageDefinition
} from "@/lib/model";

import { routeParameters } from "@/lib/model";
import ConditionEditor from "./ConditionEditor";

export default function PageInspector({
  page,
  pages,
  onChange
}: {
  page: PageDefinition;
  pages: PageDefinition[];
  onChange: (page: PageDefinition) => void;
}) {
  const access: PageAccess = page.access ?? {
    type: "public"
  };

  const params = routeParameters(page.route);

  function updateAccess(next: PageAccess | undefined) {
    const result = { ...page } as PageDefinition;

    if (!next || next.type === "public") {
      delete (result as { access?: PageAccess }).access;
    } else {
      (result as { access?: PageAccess }).access = next;
    }

    onChange(result);
  }

  function updateSample(name: string, sample: string) {
    const current = page.parameters ?? [];
    const exists = current.some((item) => item.name === name);

    const next = exists
      ? current.map((item) =>
          item.name === name ? { ...item, sample } : item
        )
      : [...current, { name, sample }];

    onChange({
      ...page,
      parameters: next
    });
  }

  return (
    <section className="mt-4 space-y-3 rounded-xl border bg-white p-4">
      <h3 className="text-sm font-semibold">Page settings</h3>

      <div className="text-xs text-slate-500">
        Route:{" "}
        <code className="font-mono text-slate-700">
          {page.route}
        </code>
      </div>

      {params.length > 0 && (
        <div className="space-y-2 rounded-lg bg-slate-50 p-2">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Route parameters
          </div>

          {params.map((name) => (
            <label key={name} className="property">
              {name} — preview value

              <input
                className="field"
                placeholder="e.g. 101"
                value={
                  page.parameters?.find(
                    (item) => item.name === name
                  )?.sample ?? ""
                }
                onChange={(event) =>
                  updateSample(name, event.target.value)
                }
              />
            </label>
          ))}
        </div>
      )}

      <label className="property">
        Access

        <select
          className="field"
          value={access.type}
          onChange={(event) => {
            const type = event.target
              .value as PageAccess["type"];

            if (type === "public") {
              updateAccess(undefined);
              return;
            }

            updateAccess({
              ...access,
              type,
              condition:
                type === "conditional"
                  ? access.condition ?? {
                      path: "auth.authenticated",
                      operator: "isTrue"
                    }
                  : undefined,
              roles:
                type === "role"
                  ? access.roles ?? ["admin"]
                  : undefined
            });
          }}
        >
          <option value="public">Public</option>
          <option value="guest">Guest only</option>
          <option value="authenticated">
            Authenticated users only
          </option>
          <option value="role">Role-based</option>
          <option value="conditional">
            Conditional
          </option>
        </select>
      </label>

      {access.type === "role" && (
        <label className="property">
          Allowed roles (comma separated)

          <input
            className="field"
            value={(access.roles ?? []).join(", ")}
            onChange={(event) =>
              updateAccess({
                ...access,
                roles: event.target.value
                  .split(",")
                  .map((item) => item.trim())
                  .filter(Boolean)
              })
            }
          />
        </label>
      )}

      {access.type !== "public" &&
        access.type !== "guest" && (
          <label className="property">
            If not allowed, redirect to

            <select
              className="field"
              value={access.redirectTo ?? ""}
              onChange={(event) =>
                updateAccess({
                  ...access,
                  redirectTo:
                    event.target.value || undefined
                })
              }
            >
              <option value="">
                Use authentication settings
              </option>

              {pages.map((item) => (
                <option key={item.key} value={item.route}>
                  {item.name} ({item.route})
                </option>
              ))}
            </select>
          </label>
        )}

      {(access.type === "authenticated" ||
        access.type === "role" ||
        access.type === "guest") && (
        <label className="check">
          <input
            type="checkbox"
            checked={Boolean(access.returnAfterLogin)}
            onChange={(event) =>
              updateAccess({
                ...access,
                returnAfterLogin: event.target.checked
              })
            }
          />
          Return to this page after login
        </label>
      )}

      {access.type === "conditional" && (
        <div className="rounded-lg border p-3">
          <ConditionEditor
            title="Conditional access"
            condition={access.condition}
            onChange={(condition) =>
              updateAccess({
                ...access,
                condition
              } as PageAccess)
            }
          />
        </div>
      )}
    </section>
  );
}
