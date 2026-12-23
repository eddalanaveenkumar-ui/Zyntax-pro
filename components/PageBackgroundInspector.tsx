"use client";

import { useEffect, useState } from "react";

import { Trash2 } from "lucide-react";

import { ColorSchema } from "@/lib/design";

import {
  ImageUrlSchema,
  type PageBackground,
  type PageDefinition
} from "@/lib/model";

import { ColorField } from "./DesignInspector";

interface Props {
  page: PageDefinition;

  onChange: (
    background: PageBackground | undefined,
    field: keyof PageBackground
  ) => void;
}

/*
 * Shown when the sheet itself is selected. Half-typed values stay
 * in local drafts, so the page only ever receives valid ones.
 */
export default function PageBackgroundInspector({
  page,
  onChange
}: Props) {
  const { color, image, imageFit = "cover" } =
    page.background ?? {};

  const [colorDraft, setColorDraft] = useState<string | null>(null);
  const [imageDraft, setImageDraft] = useState<string | null>(null);
  const [checked, setChecked] = useState<{
    image: string;
    state: "ready" | "failed";
  } | null>(null);

  const imageState =
    checked && checked.image === image ? checked.state : "loading";

  // Undo, redo and saved changes replace anything half-typed.
  useEffect(() => setColorDraft(null), [color]);

  useEffect(() => setImageDraft(null), [image]);

  function update(
    field: keyof PageBackground,
    changes: Partial<PageBackground>
  ) {
    const next = { ...page.background, ...changes };

    if (!next.image) {
      delete next.image;
      delete next.imageFit;
    }

    if (!next.color) delete next.color;

    onChange(
      next.color || next.image ? next : undefined,
      field
    );
  }

  function changeColor(value: string) {
    if (!ColorSchema.safeParse(value).success) {
      setColorDraft(value);
      return;
    }

    setColorDraft(null);
    update("color", { color: value });
  }

  function changeImage(value: string) {
    const parsed = ImageUrlSchema.safeParse(value);

    if (parsed.success) {
      setImageDraft(null);
      update("image", { image: parsed.data });
      return;
    }

    setImageDraft(value);

    // Clearing the field removes the image.
    if (!value.trim()) update("image", { image: undefined });
  }

  const invalidLink =
    Boolean(imageDraft?.trim()) &&
    ImageUrlSchema.safeParse(imageDraft).error?.issues[0].message;

  return (
    <div
      className="space-y-5 p-5"
      data-testid="page-background-inspector"
    >
      <div>
        <h2 className="font-semibold">Page: {page.name}</h2>

        <p className="mt-1 text-xs text-slate-500">
          The sheet is selected. Click a component to edit that
          component instead.
        </p>
      </div>

      <section
        className="space-y-3 rounded-xl border p-4"
        onBlur={() => setColorDraft(null)}
      >
        <ColorField
          label="Background color"
          value={colorDraft ?? color}
          fallback="#ffffff"
          onChange={changeColor}
        />

        {color && (
          <button
            type="button"
            className="btn-secondary w-full"
            onClick={() => update("color", { color: undefined })}
          >
            Reset to white
          </button>
        )}
      </section>

      <section className="space-y-3 rounded-xl border p-4">
        <label className="property">
          Background image link

          <input
            type="url"
            className="field"
            placeholder="https://example.com/photo.jpg"
            value={imageDraft ?? image ?? ""}
            onChange={(event) => changeImage(event.target.value)}
          />
        </label>

        {invalidLink && (
          <p role="alert" className="error-text">
            {invalidLink}
          </p>
        )}

        {image && (
          <>
            <img
              key={image}
              src={image}
              alt="Background image"
              hidden={imageState !== "ready"}
              className="max-h-40 w-full rounded-lg border bg-slate-50 object-contain"
              onLoad={() => setChecked({ image, state: "ready" })}
              onError={() => setChecked({ image, state: "failed" })}
            />

            {imageState === "loading" && (
              <p className="text-xs text-slate-500">
                Loading image…
              </p>
            )}

            {imageState === "failed" && (
              <p role="alert" className="error-text">
                This link did not open as an image. Right-click the
                image on its website, choose “Copy image address”
                and paste that link here.
              </p>
            )}

            <label className="property">
              Image size

              <select
                className="field"
                value={imageFit}
                onChange={(event) =>
                  update("imageFit", {
                    imageFit: event.target
                      .value as PageBackground["imageFit"]
                  })
                }
              >
                <option value="cover">Fill the page (crops)</option>
                <option value="contain">Show whole image</option>
                <option value="stretch">Stretch to fit</option>
                <option value="tile">Repeat</option>
              </select>
            </label>

            <button
              type="button"
              className="btn-danger w-full gap-2"
              onClick={() => update("image", { image: undefined })}
            >
              <Trash2 size={15} />
              Remove image
            </button>
          </>
        )}

        <p className="text-xs text-slate-400">
          The image stays on its own website. If it is removed
          there, it disappears from this page too.
        </p>
      </section>
    </div>
  );
}
