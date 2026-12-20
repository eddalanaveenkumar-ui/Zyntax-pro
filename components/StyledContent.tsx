"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode
} from "react";

import type { ComponentDefinition } from "@/lib/model";

import { shadows } from "@/lib/design";

interface Props {
  component: ComponentDefinition;

  children: ReactNode;

  editing: boolean;
}

type CustomStyles = CSSProperties &
  Record<
    `--zyntax-${string}`,
    string | number | undefined
  >;

export default function StyledContent({
  component,
  children,
  editing
}: Props) {
  const ref = useRef<HTMLDivElement>(null);

  const [running, setRunning] = useState(false);

  const animation = component.animation;

  const design = component.design ?? {};

  function play() {
    const element = ref.current;

    if (!element || !animation) return;

    if (animation.name === "none") return;

    element.style.animationName = "none";

    void element.offsetWidth;

    element.style.animationName = "";

    setRunning(true);
  }

  useEffect(() => {
    if (
      !editing &&
      animation?.trigger === "load" &&
      animation.name !== "none"
    ) {
      setRunning(true);
    } else {
      setRunning(false);
    }
  }, [editing, animation?.trigger, animation?.name]);

  useEffect(() => {
    if (!editing) return;

    function preview(event: Event) {
      const detail = (event as CustomEvent<string>).detail;

      if (detail === component.key) {
        play();
      }
    }

    window.addEventListener(
      "zyntax-preview-animation",
      preview
    );

    return () => {
      window.removeEventListener(
        "zyntax-preview-animation",
        preview
      );
    };
  });

  const style: CustomStyles = {
    opacity:
      design.opacity === undefined
        ? undefined
        : design.opacity / 100,

    "--zyntax-bg": design.backgroundColor,

    "--zyntax-color": design.textColor,

    "--zyntax-border-color": design.borderColor,

    "--zyntax-border-width":
      design.borderWidth !== undefined
        ? `${design.borderWidth}px`
        : undefined,

    "--zyntax-border-style": design.borderStyle,

    "--zyntax-radius":
      design.borderRadius !== undefined
        ? `${design.borderRadius}px`
        : undefined,

    "--zyntax-font": design.fontFamily,

    "--zyntax-font-weight": design.fontWeight,

    "--zyntax-font-size":
      design.fontSize !== undefined
        ? `${design.fontSize}px`
        : undefined,

    "--zyntax-align": design.textAlign,

    "--zyntax-spacing":
      design.letterSpacing !== undefined
        ? `${design.letterSpacing}px`
        : undefined,

    "--zyntax-shadow": design.shadow
      ? shadows[design.shadow]
      : undefined,

    "--zyntax-hover-bg": design.hoverBackground,

    "--zyntax-hover-color": design.hoverColor,

    "--zyntax-hover-scale": design.hoverScale,

    "--zyntax-transition": `${design.transitionDuration ?? 200}ms`,

    "--zyntax-width":
      design.width !== undefined
        ? `${design.width}%`
        : undefined,

    "--zyntax-min-height":
      design.minHeight !== undefined
        ? `${design.minHeight}px`
        : undefined,

    "--zyntax-gradient": design.gradientEnabled
      ? `linear-gradient(
          ${design.gradientAngle ?? 135}deg,
          ${design.backgroundColor ?? "#6366f1"},
          ${design.gradientColor ?? "#9333ea"}
        )`
      : undefined,

    animationName:
      running && animation && animation.name !== "none"
        ? `zyntax-${animation.name}`
        : undefined,

    animationDuration: animation
      ? `${animation.duration}ms`
      : undefined,

    animationDelay: animation
      ? `${animation.delay}ms`
      : undefined,

    animationTimingFunction: animation?.easing,

    animationIterationCount: animation?.infinite
      ? "infinite"
      : animation?.repeat,

    animationFillMode: "backwards"
  };

  const enabledStyles = [
    design.backgroundColor && "background",
    design.textColor && "color",
    design.gradientEnabled && "gradient",
    design.borderColor && "border-color",
    design.borderWidth !== undefined && "border-width",
    design.borderStyle && "border-style",
    design.borderRadius !== undefined && "radius",
    design.fontFamily && "font",
    design.fontWeight !== undefined && "weight",
    design.fontSize !== undefined && "font-size",
    design.textAlign && "align",
    design.letterSpacing !== undefined && "spacing",
    design.shadow && "shadow",
    design.hoverBackground && "hover-bg",
    design.hoverColor && "hover-color",
    design.hoverScale !== undefined && "hover-scale",
    design.width !== undefined && "width",
    design.minHeight !== undefined && "min-height"
  ]
    .filter(Boolean)
    .join(" ");

  if (!component.design && !component.animation && !editing) {
    return <>{children}</>;
  }

  return (
    <div
      ref={ref}
      data-zyntax-design={enabledStyles}
      data-zyntax-type={component.type}
      className="zyntax-styled min-w-0"
      style={style}
      onMouseEnter={() => {
        if (!editing && animation?.trigger === "hover") {
          play();
        }
      }}
      onMouseLeave={() => {
        if (animation?.trigger === "hover") {
          setRunning(false);
        }
      }}
      onClick={() => {
        if (!editing && animation?.trigger === "click") {
          play();
        }
      }}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) {
          setRunning(false);
        }
      }}
    >
      {children}
    </div>
  );
}
