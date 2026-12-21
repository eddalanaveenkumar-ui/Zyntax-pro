"use client";

import {
  ComponentSchema,
  formatValidationError,
  type ApiConfig,
  type AuthSettings,
  type ComponentDefinition,
  type PageDefinition,
  type UiVariable
} from "@/lib/model";

import { registry } from "@/lib/registry";
import { isFieldComponent } from "@/lib/forms";
import { descendants } from "@/lib/tree";
import { getDefaultLayout } from "@/lib/layout/responsive-layout";
import ResponsiveLayoutInspector from "./inspector/ResponsiveLayoutInspector";

import AnimationInspector from "./AnimationInspector";
import {
  BindingField,
  bindingsOf,
  buildBindingSources,
  withBinding
} from "./BindingPicker";
import ConditionEditor from "./ConditionEditor";
import DesignInspector from "./DesignInspector";
import ExtraInspector from "./ExtraInspector";
import FieldInspector from "./FieldInspector";
import FormInspector from "./FormInspector";
import MediaInspector from "./MediaInspector";
import PositionInspector from "./PositionInspector";
import RepeaterInspector from "./RepeaterInspector";
import WorkflowEditor from "./WorkflowEditor";

interface Props {
  component: ComponentDefinition | undefined;
  components: ComponentDefinition[];
  pages: PageDefinition[];
  currentPage?: PageDefinition;
  apis?: ApiConfig[];
  variables?: UiVariable[];
  onChange: (component: ComponentDefinition) => void;
  onDelete: () => void;
  onMove: (offset: -1 | 1) => void;
  onParent: (parent: string | null) => void;
}

function NumericField({
  label,
  value,
  onChange,
  min = 0,
  max = 128
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
}) {
  return (
    <label className="property">
      {label}

      <input
        type="number"
        className="field"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(event) => {
          onChange(Number(event.target.value));
        }}
      />
    </label>
  );
}

export default function Inspector({
  component: c,
  components,
  pages,
  currentPage,
  apis = [],
  variables = [],
  onChange,
  onDelete,
  onMove,
  onParent
}: Props) {
  if (!c) {
    return (
      <div className="p-5">
        <h2 className="font-semibold">Properties</h2>

        <p className="mt-3 text-sm text-slate-500">
          Select a component on the canvas to configure its
          properties, validation, data bindings and actions.
        </p>
      </div>
    );
  }

  const validation = ComponentSchema.safeParse(c);
  const unavailableParents = descendants(components, c.key);

  const duplicateId = components.some(
    (item) => item.key !== c.key && item.id === c.id
  );

  const sources = buildBindingSources({
    apis,
    variables,
    pages,
    currentPage,
    components
  });

  const bindings = bindingsOf(c);

  function setBinding(
    property: string,
    path: string | undefined
  ) {
    onChange(withBinding(c!, property, path));
  }

  const isForm = c.type === "form";
  const isButton = c.type === "button";
  const isMedia =
    c.type === "image" ||
    c.type === "logo" ||
    c.type === "avatar" ||
    c.type === "video" ||
    c.type === "audio";

  return (
    <div className="space-y-5 p-5">
      <div>
        <h2 className="font-semibold">
          {registry[c.type].label}
        </h2>
        <p className="text-xs text-slate-500">
          Properties and events
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn-small"
          onClick={() => onMove(-1)}
        >
          ↑ Move up
        </button>

        <button
          type="button"
          className="btn-small"
          onClick={() => onMove(1)}
        >
          ↓ Move down
        </button>

        <button
          type="button"
          className="btn-danger"
          onClick={onDelete}
        >
          Delete
        </button>
      </div>

      <label className="property">
        Component ID

        <input
          className="field"
          value={c.id}
          maxLength={64}
          onChange={(event) =>
            onChange({ ...c, id: event.target.value })
          }
        />
      </label>

      {duplicateId && (
        <p className="error-text">
          Component IDs must be unique.
        </p>
      )}

      {!validation.success && (
        <p className="error-text whitespace-pre-wrap">
          {formatValidationError(validation.error)}
        </p>
      )}

      <label className="property">
        Parent

        <select
          className="field"
          value={c.parent ?? ""}
          onChange={(event) =>
            onParent(event.target.value || null)
          }
        >
          <option value="">Page canvas</option>

          {components
            .filter(
              (item) =>
                registry[item.type].acceptsChildren &&
                (item.type !== "form" || c.type !== "form") &&
                !unavailableParents.has(item.key)
            )
            .map((item) => (
              <option key={item.key} value={item.key}>
                {item.id}
              </option>
            ))}
        </select>
      </label>

      <label className="check">
        <input
          type="checkbox"
          checked={c.visible}
          onChange={(event) =>
            onChange({ ...c, visible: event.target.checked })
          }
        />
        Visible
      </label>

      <div className="grid grid-cols-2 gap-3">
        <NumericField
          label="Margin"
          value={c.margin}
          onChange={(margin) => onChange({ ...c, margin })}
        />

        <NumericField
          label="Padding"
          value={c.padding}
          onChange={(padding) => onChange({ ...c, padding })}
        />
      </div>

      <PositionInspector
        component={c}
        onChange={onChange}
      />

      {(c.type === "heading" || c.type === "text") && (
        <>
          <BindingField
            label="Content"
            value={c.content}
            onChange={(content) =>
              onChange({ ...c, content })
            }
            binding={bindings.content}
            onBindingChange={(path) =>
              setBinding("content", path)
            }
            sources={sources}
            multiline
          />

          <NumericField
            label="Text size"
            min={10}
            max={96}
            value={c.size}
            onChange={(size) => onChange({ ...c, size })}
          />

          <p className="text-xs text-slate-500">
            Use {"{{message}}"} or{" "}
            {"{{getProfile.data.name}}"} to display dynamic
            values.
          </p>
        </>
      )}

      {isButton && (
        <>
          <label className="property">
            Label

            <input
              className="field"
              value={c.label}
              maxLength={200}
              onChange={(event) =>
                onChange({ ...c, label: event.target.value })
              }
            />
          </label>

          <label className="check">
            <input
              type="checkbox"
              checked={c.disabled}
              onChange={(event) =>
                onChange({
                  ...c,
                  disabled: event.target.checked
                })
              }
            />
            Disabled
          </label>
        </>
      )}

      {c.type === "link" && (
        <>
          <label className="property">
            Text

            <input
              className="field"
              value={c.label}
              maxLength={300}
              onChange={(event) =>
                onChange({ ...c, label: event.target.value })
              }
            />
          </label>

          <label className="property">
            Link type

            <select
              className="field"
              value={c.linkType ?? "internal"}
              onChange={(event) =>
                onChange({
                  ...c,
                  linkType: event.target
                    .value as typeof c.linkType
                })
              }
            >
              <option value="internal">Internal page</option>
              <option value="external">External URL</option>
              <option value="email">Email</option>
              <option value="phone">Phone</option>
              <option value="section">Section</option>
              <option value="download">Download</option>
              <option value="dynamic">Dynamic route</option>
            </select>
          </label>

          {(c.linkType === "internal" ||
            c.linkType === "dynamic" ||
            !c.linkType) && (
            <label className="property">
              Destination page

              <select
                className="field"
                value={
                  pages.some(
                    (page) =>
                      page.route === c.href ||
                      page.route ===
                        `${c.href}/:id`
                  )
                    ? pages.find(
                        (page) =>
                          page.route === c.href ||
                          page.route ===
                            `${c.href}/:id`
                      )!.route
                    : ""
                }
                onChange={(event) => {
                  if (!event.target.value) return;
                  onChange({
                    ...c,
                    href: event.target.value
                  });
                }}
              >
                <option value="">
                  Custom / current value
                </option>
                {pages.map((page) => (
                  <option key={page.key} value={page.route}>
                    {page.name} ({page.route})
                  </option>
                ))}
              </select>
            </label>
          )}

          <BindingField
            label="Destination"
            value={c.href}
            onChange={(href) => onChange({ ...c, href })}
            binding={bindings.href}
            onBindingChange={(path) =>
              setBinding("href", path)
            }
            sources={sources}
            placeholder="/dashboard, https://example.com, mailto:…"
          />

          <label className="check">
            <input
              type="checkbox"
              checked={Boolean(c.newTab)}
              onChange={(event) =>
                onChange({
                  ...c,
                  newTab: event.target.checked
                })
              }
            />
            Open in new tab
          </label>

          <label className="property">
            Underline

            <select
              className="field"
              value={c.underline ?? "hover"}
              onChange={(event) =>
                onChange({
                  ...c,
                  underline: event.target
                    .value as typeof c.underline
                })
              }
            >
              <option value="none">None</option>
              <option value="hover">On hover</option>
              <option value="always">Always</option>
            </select>
          </label>
        </>
      )}

      {isFieldComponent(c) && (
        <FieldInspector
          key={`field-${c.key}`}
          component={c}
          components={components}
          onChange={onChange}
        />
      )}

      {isForm && (
        <FormInspector
          key={`form-${c.key}`}
          component={c}
          components={components}
          onChange={onChange}
        />
      )}

      {c.type === "container" && (
        <>
          <label className="property">
            HTML element
            <select className="field" value={c.tag ?? "div"} onChange={(event) => onChange({ ...c, tag: event.target.value as NonNullable<typeof c.tag> })}>
              <option value="div">Div</option><option value="section">Section</option><option value="header">Header</option><option value="footer">Footer</option><option value="main">Main</option><option value="article">Article</option><option value="aside">Aside</option><option value="nav">Navigation</option>
            </select>
          </label>
          <label className="property">
            Layout mode
            <select className="field" value={c.layoutMode ?? c.direction} onChange={(event) => {
              const layoutMode = event.target.value as NonNullable<typeof c.layoutMode>;
              onChange({ ...c, layoutMode, direction: layoutMode === "row" ? "row" : "column" });
            }}>
              <option value="free">Free</option><option value="block">Block</option><option value="inline">Inline</option><option value="row">Flex row</option><option value="column">Flex column</option><option value="grid">CSS Grid</option>
            </select>
          </label>
          {c.layoutMode === "grid" ? <>
            <NumericField label="Columns" value={c.columns ?? 3} min={1} max={12} onChange={(columns) => onChange({ ...c, columns })} />
            <NumericField label="Rows" value={c.rows ?? 1} min={1} max={12} onChange={(rows) => onChange({ ...c, rows })} />
            <NumericField label="Column gap (px)" value={c.columnGap ?? c.gap} min={0} max={500} onChange={(columnGap) => onChange({ ...c, columnGap })} />
            <NumericField label="Row gap (px)" value={c.rowGap ?? c.gap} min={0} max={500} onChange={(rowGap) => onChange({ ...c, rowGap })} />
            <NumericField label="Minimum item width (px)" value={c.minimumItemWidth ?? 240} min={80} max={2000} onChange={(minimumItemWidth) => onChange({ ...c, minimumItemWidth })} />
            <label className="check"><input type="checkbox" checked={c.responsiveGrid ?? true} onChange={(event) => onChange({ ...c, responsiveGrid: event.target.checked })} /> Automatically fit grid columns</label>
          </> : <>
            <NumericField label="Gap" value={c.gap} onChange={(gap) => onChange({ ...c, gap })} />
            <label className="check"><input type="checkbox" checked={c.layoutMode === "row"} onChange={(event) => onChange({ ...c, layoutMode: event.target.checked ? "row" : "column", direction: event.target.checked ? "row" : "column" })} /> Wrap row items</label>
          </>}
        </>
      )}

      <ResponsiveLayoutInspector
        value={c.responsiveLayout ?? getDefaultLayout(c.type === "container" ? c.tag ?? c.type : c.type)}
        isContainer={registry[c.type].acceptsChildren}
        onChange={(responsiveLayout) => onChange({ ...c, responsiveLayout } as ComponentDefinition)}
      />

      {isMedia && (
        <section className="space-y-3 rounded-xl border bg-white p-4">
          <h3 className="text-sm font-semibold">Source</h3>

          {c.type !== "avatar" && c.type !== "logo" ? (
            <>
              <label className="property">
                Source type

                <select
                  className="field"
                  value={c.source ?? "upload"}
                  onChange={(event) =>
                    onChange({
                      ...c,
                      source: event.target.value as
                        | "upload"
                        | "url"
                        | "dynamic"
                    })
                  }
                >
                  <option value="upload">Upload</option>
                  <option value="url">URL</option>
                  <option value="dynamic">
                    Dynamic data
                  </option>
                </select>
              </label>

              {(c.source === "url" ||
                c.source === "dynamic" ||
                c.url) && (
                <label className="property">
                  URL

                  <input
                    className="field"
                    placeholder="e.g. https://cdn.example.com/a.mp4 or {{item.url}}"
                    value={c.url ?? ""}
                    onChange={(event) =>
                      onChange({
                        ...c,
                        url: event.target.value || undefined
                      })
                    }
                  />
                </label>
              )}
            </>
          ) : null}

          <BindingField
            label={
              c.type === "video"
                ? "Video source binding"
                : c.type === "audio"
                  ? "Audio source binding"
                  : "Image source binding"
            }
            value={c.url ?? ""}
            onChange={(url) =>
              onChange({
                ...c,
                url: url || undefined
              })
            }
            binding={bindings.src}
            onBindingChange={(path) =>
              setBinding("src", path)
            }
            sources={sources}
            placeholder="Bind to getVideo.data.videoUrl or item.thumbnail"
          />

          {c.type === "image" && (
            <>
              <label className="property">
                Loading

                <select
                  className="field"
                  value={c.loading ?? "lazy"}
                  onChange={(event) =>
                    onChange({
                      ...c,
                      loading: event.target.value as
                        | "lazy"
                        | "eager"
                    })
                  }
                >
                  <option value="lazy">Lazy</option>
                  <option value="eager">Eager</option>
                </select>
              </label>

              <label className="property">
                Position

                <select
                  className="field"
                  value={c.objectPosition ?? "center"}
                  onChange={(event) =>
                    onChange({
                      ...c,
                      objectPosition:
                        event.target.value || undefined
                    })
                  }
                >
                  <option value="center">Center</option>
                  <option value="top">Top</option>
                  <option value="bottom">Bottom</option>
                  <option value="left">Left</option>
                  <option value="right">Right</option>
                </select>
              </label>

              <label className="check">
                <input
                  type="checkbox"
                  checked={Boolean(c.clickable)}
                  onChange={(event) =>
                    onChange({
                      ...c,
                      clickable: event.target.checked
                    })
                  }
                />
                Clickable (uses the URL above)
              </label>
            </>
          )}

          {c.type === "video" && (
            <>
              <label className="check">
                <input
                  type="checkbox"
                  checked={c.pip !== false}
                  onChange={(event) =>
                    onChange({
                      ...c,
                      pip: event.target.checked
                    })
                  }
                />
                Picture-in-picture
              </label>

              <label className="check">
                <input
                  type="checkbox"
                  checked={c.fullscreen !== false}
                  onChange={(event) =>
                    onChange({
                      ...c,
                      fullscreen: event.target.checked
                    })
                  }
                />
                Fullscreen
              </label>
            </>
          )}
        </section>
      )}

      {(c.type === "badge" || c.type === "progress") && (
        <BindingField
          label={c.type === "badge" ? "Label" : "Value"}
          value={
            c.type === "badge"
              ? c.label
              : String(c.value)
          }
          onChange={(value) =>
            c.type === "badge"
              ? onChange({ ...c, label: value })
              : onChange({
                  ...c,
                  value: Math.min(
                    100,
                    Math.max(0, Number(value) || 0)
                  )
                })
          }
          binding={
            bindings[c.type === "badge" ? "label" : "value"]
          }
          onBindingChange={(path) =>
            setBinding(
              c.type === "badge" ? "label" : "value",
              path
            )
          }
          sources={sources}
        />
      )}

      <ExtraInspector
        key={`extra-${c.key}`}
        component={c}
        onChange={onChange}
      />

      {isMedia && (
        <MediaInspector
          key={c.key}
          component={c}
          onChange={onChange}
        />
      )}

      <DesignInspector
        key={`design-${c.key}`}
        design={c.design}
        onChange={(design) =>
          onChange({
            ...c,
            design
          })
        }
      />

      <AnimationInspector
        key={`animation-${c.key}`}
        componentKey={c.key}
        animation={c.animation}
        onChange={(animation) =>
          onChange({
            ...c,
            animation
          })
        }
      />

      <RepeaterInspector
        key={`repeat-${c.key}`}
        component={c}
        apis={apis}
        variables={variables}
        onChange={onChange}
      />

      <ConditionEditor
        key={`condition-${c.key}`}
        title="Visibility condition"
        condition={c.visibility}
        onChange={(visibility) => {
          const next = { ...c } as ComponentDefinition;

          if (visibility) {
            (next as { visibility?: typeof visibility }).visibility =
              visibility;
          } else {
            delete (next as { visibility?: unknown }).visibility;
          }

          onChange(next);
        }}
        paths={sources.map((source) => source.path)}
      />

      {isForm && (
        <WorkflowEditor
          key={`submit-${c.key}`}
          event="onSubmit"
          workflow={c.onSubmit}
          pages={pages}
          apis={apis}
          onChange={(onSubmit) =>
            onChange({ ...c, onSubmit })
          }
        />
      )}

      {isButton && (
        <WorkflowEditor
          key={`click-${c.key}`}
          event="onClick"
          workflow={c.onClick}
          pages={pages}
          apis={apis}
          onChange={(onClick) =>
            onChange({ ...c, onClick })
          }
        />
      )}

      {!isForm && !isButton && (
        <WorkflowEditor
          key={`actions-${c.key}`}
          event="onClick"
          workflow={c.onClick ?? []}
          pages={pages}
          apis={apis}
          onChange={(onClick) => {
            const next = { ...c } as ComponentDefinition;

            if (onClick.length > 0) {
              (
                next as { onClick?: typeof onClick }
              ).onClick = onClick;
            } else {
              delete (next as { onClick?: unknown }).onClick;
            }

            onChange(next);
          }}
        />
      )}
    </div>
  );
}
