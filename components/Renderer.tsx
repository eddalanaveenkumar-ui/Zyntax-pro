"use client";

import type { CSSProperties, ReactNode } from "react";

import PositionableContent from "./PositionableContent";
import StyledContent from "./StyledContent";

import {
  componentBindingPath,
  evaluateCondition,
  type ApiState
} from "@/lib/data";

import {
  componentLayoutStyle,
  isPositionable,
  type ComponentDefinition,
  type Condition,
  type Repeater,
  type Workflow
} from "@/lib/model";

import {
  registry,
  renderRegistered,
  type RenderContext
} from "@/lib/registry";
import { getDefaultLayout, getElementStyle, type LayoutMode } from "@/lib/layout/responsive-layout";

import {
  buildResolveContext,
  RuntimeScope,
  useRuntime,
  type RuntimeValue
} from "@/lib/runtime-context";

interface RendererProps {
  components: ComponentDefinition[];
  waterFlow?: boolean;
  text?: (value: string) => string;
  run?: (workflow: Workflow) => void;
}

function isAutoLayoutParent(
  components: ComponentDefinition[],
  parentKey: string | null
): boolean {
  if (!parentKey) return false;

  const parent = components.find(
    (component) => component.key === parentKey
  );

  if (!parent) return false;
  if (parent.type === "form") {
    return parent.formLayout === "vertical" || parent.formLayout === "horizontal" || parent.formLayout === "grid";
  }
  if (parent.type === "container") {
    const mode = parent.responsiveLayout?.mode ?? parent.layoutMode ?? parent.direction;
    return mode !== "free";
  }
  return false;
}

function ClickableNode({
  component,
  children
}: {
  component: ComponentDefinition;
  children: ReactNode;
}) {
  const runtime = useRuntime();
  const workflow = component.onClick;

  if (
    !runtime ||
    !workflow ||
    workflow.length === 0 ||
    component.type === "button"
  ) {
    return <>{children}</>;
  }

  return (
    <div
      style={{ cursor: "pointer" }}
      onClick={(event) => {
        event.stopPropagation();
        void runtime.runWorkflow(workflow);
      }}
    >
      {children}
    </div>
  );
}

function ConditionalNode({
  condition,
  children
}: {
  condition?: Condition;
  children: ReactNode;
}) {
  const runtime = useRuntime();

  if (!runtime || !condition) return <>{children}</>;

  return evaluateCondition(
    condition,
    buildResolveContext(runtime)
  ) ? (
    <>{children}</>
  ) : null;
}

/*
 * Register content rendered inside the current runtime scope
 * (top level or a repeater item).
 */
function BoundContent({
  component,
  components,
  waterFlow,
  overrideText,
  overrideRun,
  children
}: {
  component: ComponentDefinition;
  components: ComponentDefinition[];
  waterFlow: boolean;
  overrideText?: (value: string) => string;
  overrideRun?: (workflow: Workflow) => void;
  children: ReactNode;
}) {
  const runtime = useRuntime();

  const context: RenderContext = {
    editing: false,
    waterFlow,
    components,
    text: (value) =>
      overrideText
        ? overrideText(value)
        : runtime
          ? runtime.interpolate(value)
          : value,
    run: (workflow) => {
      if (overrideRun) {
        overrideRun(workflow);
      } else if (runtime) {
        void runtime.runWorkflow(workflow);
      }
    },
    binding: runtime
      ? (target, property) => {
          const path = componentBindingPath(
            target,
            property
          );

          return path ? runtime.resolve(path) : undefined;
        }
      : undefined
  };

  return (
    <>
      {renderRegistered(component, context, children)}
    </>
  );
}

function repeatApiState(
  runtime: RuntimeValue,
  source: string
): ApiState | undefined {
  const root = source.split(".")[0];

  return runtime.apis[root];
}

function RepeatBlock({
  repeat,
  renderItem
}: {
  repeat: Repeater;
  renderItem: () => ReactNode;
}) {
  const runtime = useRuntime();

  if (!runtime) return <>{renderItem()}</>;

  const source = repeat.source.trim();
  const resolved = source ? runtime.resolve(source) : undefined;
  const apiState = repeatApiState(runtime, source);
  const sourceRoot = source.split(".")[0];

  if (apiState?.loading && resolved === undefined) {
    return (
      <div className="py-6 text-center text-sm text-slate-500">
        {repeat.loadingText ?? "Loading…"}
      </div>
    );
  }

  if (
    apiState?.error &&
    (resolved === undefined || resolved === null)
  ) {
    return (
      <div
        role="alert"
        className="flex flex-col items-center gap-2 py-6 text-center text-sm text-red-600"
      >
        <span>
          {repeat.errorText ?? "Something went wrong."}:{" "}
          {apiState.error}
        </span>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => runtime.retryApi(sourceRoot)}
        >
          Retry
        </button>
      </div>
    );
  }

  const items = Array.isArray(resolved)
    ? resolved.slice(0, repeat.maxItems)
    : resolved === undefined || resolved === null
      ? []
      : [resolved];

  if (items.length === 0) {
    return (
      <div className="py-6 text-center text-sm text-slate-500">
        {repeat.emptyText ?? "No items found."}
      </div>
    );
  }

  const layoutClass =
    repeat.layout === "grid" ||
    repeat.layout === "pagination" ||
    repeat.layout === "loadMore" ||
    repeat.layout === "infinite"
      ? "zyntax-repeat-grid"
      : repeat.layout === "list"
        ? "zyntax-repeat-list"
        : repeat.layout === "carousel"
          ? "zyntax-repeat-carousel"
          : "zyntax-repeat-row";

  const style = {
    ["--repeat-gap" as string]: `${repeat.gap}px`,
    ["--cols-desktop" as string]: repeat.columns.desktop,
    ["--cols-tablet" as string]: repeat.columns.tablet,
    ["--cols-mobile" as string]: repeat.columns.mobile
  } as CSSProperties;

  return (
    <div className={layoutClass} style={style}>
      {items.map((item, index) => {
        const keyValue =
          repeat.keyField &&
          item &&
          typeof item === "object"
            ? (item as Record<string, unknown>)[
                repeat.keyField
              ]
            : undefined;

        return (
          <RuntimeScope
            key={
              keyValue !== undefined && keyValue !== null
                ? String(keyValue)
                : index
            }
            item={item}
            index={index}
          >
            <div className="min-w-0">{renderItem()}</div>
          </RuntimeScope>
        );
      })}
    </div>
  );
}

/*
 * Runtime renderer used by preview and exported applications.
 * Components with pixel layout render as absolutely positioned
 * elements inside their parent frame; other components keep
 * the original flow rendering.
 */
export default function Renderer({
  components,
  waterFlow = false,
  text,
  run
}: RendererProps) {
  function renderContent(
    component: ComponentDefinition,
    children: ReactNode
  ): ReactNode {
    const registered = (
      <BoundContent
        component={component}
        components={components}
        waterFlow={waterFlow}
        overrideText={text}
        overrideRun={run}
      >
        {children}
      </BoundContent>
    );

    const styled = (
      <StyledContent component={component} editing={false}>
        {registered}
      </StyledContent>
    );

    const legacyPositioned =
      isPositionable(component) &&
      !component.layout &&
      Boolean(component.position);

    const content = legacyPositioned ? (
      <PositionableContent
        component={component}
        editing={false}
        selected={false}
      >
        {styled}
      </PositionableContent>
    ) : (
      styled
    );

    const layoutStyle = component.layout
      ? componentLayoutStyle(component.layout)
      : undefined;

    return (
      <div
        data-visual-root
        className={
          layoutStyle || component.repeat?.enabled
            ? "zyntax-node-fill"
            : undefined
        }
        style={{ position: "relative" }}
      >
        <ClickableNode component={component}>
          {component.repeat?.enabled ? (
            <RepeatBlock
              repeat={component.repeat}
              renderItem={() => content}
            />
          ) : (
            content
          )}
        </ClickableNode>
      </div>
    );
  }

  function renderLevel(parent: string | null): ReactNode {
    const parentComponent = parent ? components.find((item) => item.key === parent) : undefined;
    const parentMode: LayoutMode = parent === null
      ? (waterFlow ? "column" : "free")
      : parentComponent?.type === "form"
        ? (parentComponent.formLayout === "horizontal" ? "row" : parentComponent.formLayout === "grid" ? "grid" : parentComponent.formLayout === "free" ? "free" : "column")
        : parentComponent?.type === "container"
          ? (parentComponent.responsiveLayout?.mode ?? (parentComponent.layoutMode === "row" || parentComponent.layoutMode === "grid" || parentComponent.layoutMode === "free" || parentComponent.layoutMode === "block" ? parentComponent.layoutMode : parentComponent.direction))
          : "free";
    const parentAuto = parent === null ? waterFlow : isAutoLayoutParent(components, parent);

    const items = components.filter(
      (component) => component.parent === parent
    );

    return items.map((component) => {
      if (!component.visible) return null;

      const acceptsChildren =
        registry[component.type].acceptsChildren;

      const children = acceptsChildren
        ? renderLevel(component.key)
        : null;

      const defaultChildLayout = { ...getDefaultLayout(component.type), widthMode: "fill" as const };
      const layoutStyle = parentAuto
        ? getElementStyle(component.responsiveLayout ?? defaultChildLayout, parentMode, waterFlow)
        : componentLayoutStyle(component.layout);

      return (
        <ConditionalNode
          key={component.key}
          condition={component.visibility}
        >
          <div
            id={component.id}
            className={
              layoutStyle
                ? "zyntax-canvas-node zyntax-canvas-layout"
                : "min-w-0"
            }
            style={{
              margin: layoutStyle ? 0 : component.margin,
              padding: component.padding,
              minWidth: 0,
              ...(layoutStyle ?? {}),
              ...(parentAuto
                ? {
                    width: "100%"
                  }
                : {})
            }}
          >
            {renderContent(component, children)}
          </div>
        </ConditionalNode>
      );
    });
  }

  return (
    <div className="relative h-full w-full">
      {renderLevel(null)}
    </div>
  );
}
