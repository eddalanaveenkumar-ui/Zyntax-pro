"use client";

import { useEffect, useState, type CSSProperties } from "react";

import Renderer from "@/components/Renderer";
import ResponsivePage from "@/components/runtime/ResponsivePage";
import { DEFAULT_PAGE_LAYOUT } from "@/lib/layout/responsive-layout";

import {
  errorMessage,
  readProject
} from "@/lib/api";

import {
  RouteSchema,
  matchPage,
  pageBackgroundStyle,
  pageCanvas,
  pageUsesCanvas,
  type StoredProject
} from "@/lib/model";

import { useAppRuntime } from "@/lib/app-runtime";
import { evaluatePageAccess } from "@/lib/data";
import { RuntimeContext } from "@/lib/runtime-context";

function PreviewApp({
  project,
  initialRoute,
  queryParams
}: {
  project: StoredProject;
  initialRoute: string;
  queryParams: Record<string, string>;
}) {
  const validated = RouteSchema.safeParse(initialRoute);
  const [route, setRoute] = useState(
    validated.success ? validated.data : "/"
  );
  const [notifications, setNotifications] = useState<
    string[]
  >([]);
  const [actionError, setActionError] = useState("");

  const match = matchPage(
    project.definition.pages,
    route
  );
  const page = match?.page;
  const background = pageBackgroundStyle(page?.background);
  const showsCanvas = Boolean(
    page &&
      pageUsesCanvas(page) &&
      (page.components.length > 0 || background)
  );
  // A scrolling page fills the window below the Preview bar, so the bar does
  // not add a second scrollbar.
  const fitsWindow =
    showsCanvas &&
    (page?.layoutSettings?.scrolling ?? page?.scrolling ?? false);
  const routeParams = match?.params ?? {};

  useEffect(() => {
    if (notifications.length === 0) return;

    const timer = window.setTimeout(() => {
      setNotifications([]);
    }, 4000);

    return () => window.clearTimeout(timer);
  }, [notifications]);

  function navigate(target: string) {
    const safeRoute = RouteSchema.safeParse(target);

    if (!safeRoute.success) {
      setActionError("Invalid navigation target.");
      return;
    }

    const destination = matchPage(
      project.definition.pages,
      safeRoute.data
    );

    if (!destination) {
      setActionError(`Page not found: ${target}`);
      return;
    }

    const url = new URL(window.location.href);
    url.searchParams.set("route", safeRoute.data);
    window.history.replaceState(null, "", url);

    setRoute(safeRoute.data);
    setActionError("");
  }

  const {
    value: runtimeValue,
    authLoading,
    authenticated,
    user
  } = useAppRuntime({
    definition: project.definition,
    route,
    routeParams,
    queryParams,
    navigate,
    onNotify: (message) =>
      setNotifications((current) => [
        ...current,
        message
      ]),
    onError: (message) => setActionError(message)
  });

  const guard = page
    ? evaluatePageAccess(page, project.definition, {
        authenticated,
        authLoading,
        user,
        resolve: {
          variables: runtimeValue.variables,
          apis: runtimeValue.apis,
          user: runtimeValue.user,
          authenticated: runtimeValue.authenticated,
          routeParams,
          queryParams
        }
      })
    : {
        loading: false,
        allowed: false,
        redirect: "",
        denied: false
      };

  useEffect(() => {
    if (
      page &&
      !guard.loading &&
      !guard.allowed &&
      guard.redirect
    ) {
      navigate(guard.redirect);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    page?.key,
    guard.loading,
    guard.allowed,
    guard.redirect
  ]);

  return (
    <main className={fitsWindow ? "flex h-dvh flex-col bg-white" : "min-h-screen bg-white"}>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-slate-50 px-6 py-3 text-sm">
        <div className="flex items-center gap-3">
          <span className="font-semibold text-indigo-600">
            Preview
          </span>

          <span>{project.name}</span>
          <span className="text-slate-400">/</span>

          <span data-testid="preview-page-name">
            {page?.name ?? "Missing page"}
          </span>

          <code
            data-testid="preview-route"
            className="rounded bg-slate-200 px-2 py-1 text-xs"
          >
            {route}
          </code>
        </div>

        <button
          type="button"
          className="btn-small"
          onClick={() => navigate("/")}
        >
          Return to root
        </button>
      </header>

      {actionError && (
        <div
          role="alert"
          className="bg-red-50 px-6 py-4 text-sm text-red-700"
        >
          {actionError}
        </div>
      )}

      {notifications.length > 0 && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-5 top-20 z-50 space-y-2"
        >
          {notifications.map((message, index) => (
            <div
              key={index}
              className="max-w-sm rounded-lg bg-slate-900 px-5 py-3 text-sm text-white shadow-lg"
            >
              {message}
            </div>
          ))}
        </div>
      )}

      {!page ? (
        <div className="center-state">
          <p role="alert" className="error-text">
            Page not found: {route}
          </p>
        </div>
      ) : guard.loading ? (
        <div className="center-state">
          Checking session…
        </div>
      ) : guard.denied ? (
        <div className="center-state">
          <p role="alert" className="error-text">
            You do not have access to this page.
          </p>
        </div>
      ) : !guard.allowed ? (
        <div className="center-state">
          Redirecting…
        </div>
      ) : (
        <div
          key={page.key}
          data-testid="preview-content"
          className={[
            page.scrolling === false ? "overflow-hidden" : "overflow-auto",
            fitsWindow ? "min-h-0 flex-1" : "",
            // Canvas pages have the same edges as the sheet in the editor.
            background || showsCanvas ? "" : "p-6"
          ].join(" ")}
          style={{
            ...(fitsWindow
              ? ({ "--zy-viewport-height": "100%" } as CSSProperties)
              : {}),
            scrollBehavior: page.smoothScrolling ? "smooth" : "auto",
            ...(background && !pageUsesCanvas(page)
              ? { ...background, minHeight: "100dvh" }
              : {})
          }}
        >
          <RuntimeContext.Provider value={runtimeValue}>
            {page.components.length === 0 && !background ? (
              <div className="mx-auto max-w-5xl rounded-lg border border-dashed p-12 text-center text-slate-400">
                {page.name} is empty.
              </div>
            ) : pageUsesCanvas(page) ? (
              <ResponsivePage
                settings={{
                  ...DEFAULT_PAGE_LAYOUT,
                  ...page.layoutSettings,
                  waterFlow: page.layoutSettings?.waterFlow ?? page.waterFlow ?? false,
                  scrolling: page.layoutSettings?.scrolling ?? page.scrolling ?? false,
                  sheetHeight: page.layoutSettings?.sheetHeight ?? page.sheetHeight ?? pageCanvas(page).height,
                }}
                deviceWidth={pageCanvas(page).width}
                deviceHeight={pageCanvas(page).height}
                autoGrow={page.autoGrow ?? true}
                background={background}
              >
                <Renderer
                  components={page.components}
                  waterFlow={page.layoutSettings?.waterFlow ?? page.waterFlow ?? false}
                />
              </ResponsivePage>
            ) : (
              <div className={background ? "mx-auto max-w-5xl p-8" : "mx-auto max-w-5xl rounded-xl bg-white p-8 shadow-sm"}>
                <Renderer
                  components={page.components}
                  waterFlow={page.layoutSettings?.waterFlow ?? page.waterFlow ?? false}
                />
              </div>
            )}
          </RuntimeContext.Provider>
        </div>
      )}
    </main>
  );
}

export default function PreviewPage() {
  const [project, setProject] = useState<StoredProject | null>(
    null
  );
  const [initialRoute, setInitialRoute] = useState("/");
  const [hasId, setHasId] = useState(true);
  const [queryParams, setQueryParams] = useState<
    Record<string, string>
  >({});
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);

    const id = params.get("id");
    const route = params.get("route") ?? "/";

    const query: Record<string, string> = {};

    for (const [key, value] of params.entries()) {
      if (key !== "id" && key !== "route") {
        query[key] = value;
      }
    }

    setQueryParams(query);
    setInitialRoute(route);

    if (!id) {
      setHasId(false);
      setLoadError("A project ID is required.");
      return;
    }

    let active = true;

    readProject(id)
      .then((value) => {
        if (active) setProject(value);
      })
      .catch((error) => {
        if (active) setLoadError(errorMessage(error));
      });

    return () => {
      active = false;
    };
  }, []);

  if (loadError) {
    return (
      <main className="center-state">
        <p role="alert" className="error-text">
          {loadError}
        </p>
      </main>
    );
  }

  if (!hasId || !project) {
    return (
      <main className="center-state">
        Loading saved application…
      </main>
    );
  }

  const validated = RouteSchema.safeParse(initialRoute);

  if (!validated.success) {
    return (
      <main className="center-state">
        <p role="alert" className="error-text">
          This preview route is invalid.
        </p>
      </main>
    );
  }

  return (
    <PreviewApp
      key={project.id}
      project={project}
      initialRoute={validated.data}
      queryParams={queryParams}
    />
  );
}
