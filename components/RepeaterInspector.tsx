"use client";

import type {
  ApiConfig,
  ComponentDefinition,
  Repeater,
  UiVariable
} from "@/lib/model";

const defaultRepeater = (source: string): Repeater => ({
  enabled: true,
  source,
  keyField: "id",
  layout: "grid",
  gap: 16,
  columns: {
    desktop: 3,
    tablet: 2,
    mobile: 1
  },
  maxItems: 20,
  emptyText: "No items found.",
  loadingText: "Loading…",
  errorText: "Something went wrong."
});

export default function RepeaterInspector({
  component,
  apis,
  variables,
  onChange
}: {
  component: ComponentDefinition;
  apis: ApiConfig[];
  variables: UiVariable[];
  onChange: (component: ComponentDefinition) => void;
}) {
  const repeat = component.repeat;
  const enabled = Boolean(repeat?.enabled);

  const suggestions = [
    ...apis.flatMap((api) => [
      `${api.name}.data`,
      `${api.name}.data.items`,
      `${api.name}.data.videos`,
      `${api.name}.data.results`
    ]),
    ...variables.map((variable) => variable.name)
  ];

  function update(changes: Partial<Repeater>) {
    if (!repeat) return;

    onChange({
      ...component,
      repeat: {
        ...repeat,
        ...changes
      }
    } as ComponentDefinition);
  }

  const listId = `repeat-sources-${component.key}`;

  return (
    <section className="space-y-3 rounded-xl border bg-white p-4">
      <h3 className="text-sm font-semibold">
        Repeat with data
      </h3>

      <label className="check">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(event) => {
            const next = { ...component } as ComponentDefinition;

            if (event.target.checked) {
              const source = apis[0]
                ? `${apis[0].name}.data`
                : "";

              next.repeat = defaultRepeater(source);
            } else {
              delete next.repeat;
            }

            onChange(next);
          }}
        />
        Enable repeat
      </label>

      {repeat?.enabled && (
        <>
          <label className="property">
            Data source

            <input
              className="field"
              list={listId}
              placeholder="e.g. getVideos.data"
              value={repeat.source}
              onChange={(event) =>
                update({ source: event.target.value })
              }
            />

            <datalist id={listId}>
              {suggestions.map((value) => (
                <option key={value} value={value} />
              ))}
            </datalist>
          </label>

          <label className="property">
            Unique key

            <input
              className="field"
              placeholder="e.g. id"
              value={repeat.keyField ?? ""}
              onChange={(event) =>
                update({
                  keyField: event.target.value || undefined
                })
              }
            />
          </label>

          <label className="property">
            Layout

            <select
              className="field"
              value={repeat.layout}
              onChange={(event) =>
                update({
                  layout: event.target
                    .value as Repeater["layout"]
                })
              }
            >
              <option value="grid">Responsive grid</option>
              <option value="list">Vertical list</option>
              <option value="row">Horizontal list</option>
              <option value="carousel">Carousel</option>
              <option value="pagination">Pagination</option>
              <option value="loadMore">Load more</option>
              <option value="infinite">Infinite scroll</option>
            </select>
          </label>

          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ["desktop", "Desktop"],
                ["tablet", "Tablet"],
                ["mobile", "Mobile"]
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="property">
                {label}

                <input
                  type="number"
                  min={1}
                  max={12}
                  className="field"
                  value={repeat.columns[key]}
                  onChange={(event) =>
                    update({
                      columns: {
                        ...repeat.columns,
                        [key]: Math.min(
                          12,
                          Math.max(
                            1,
                            Number(event.target.value) || 1
                          )
                        )
                      }
                    })
                  }
                />
              </label>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="property">
              Gap (px)

              <input
                type="number"
                min={0}
                max={200}
                className="field"
                value={repeat.gap}
                onChange={(event) =>
                  update({
                    gap: Math.min(
                      200,
                      Math.max(
                        0,
                        Number(event.target.value) || 0
                      )
                    )
                  })
                }
              />
            </label>

            <label className="property">
              Maximum items

              <input
                type="number"
                min={1}
                max={200}
                className="field"
                value={repeat.maxItems}
                onChange={(event) =>
                  update({
                    maxItems: Math.min(
                      200,
                      Math.max(
                        1,
                        Number(event.target.value) || 1
                      )
                    )
                  })
                }
              />
            </label>
          </div>

          <p className="rounded-lg bg-indigo-50 p-2 text-[11px] leading-4 text-indigo-700">
            Inside this component, bind properties to{" "}
            <code>item.thumbnail</code>,{" "}
            <code>item.title</code>, and other item fields.
          </p>

          <label className="property">
            Empty state text

            <input
              className="field"
              value={repeat.emptyText ?? ""}
              onChange={(event) =>
                update({
                  emptyText:
                    event.target.value || undefined
                })
              }
            />
          </label>

          <label className="property">
            Loading text

            <input
              className="field"
              value={repeat.loadingText ?? ""}
              onChange={(event) =>
                update({
                  loadingText:
                    event.target.value || undefined
                })
              }
            />
          </label>

          <label className="property">
            Error text

            <input
              className="field"
              value={repeat.errorText ?? ""}
              onChange={(event) =>
                update({
                  errorText:
                    event.target.value || undefined
                })
              }
            />
          </label>
        </>
      )}
    </section>
  );
}
