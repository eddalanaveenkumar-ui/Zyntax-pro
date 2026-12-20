"use client";

import { useRef, useState } from "react";

import { Upload, Trash2 } from "lucide-react";

import type { ComponentDefinition } from "@/lib/model";

type MediaComponent = Extract<
  ComponentDefinition,
  {
    type: "image" | "video" | "audio" | "avatar" | "logo";
  }
>;

interface Props {
  component: MediaComponent;

  onChange: (component: MediaComponent) => void;
}

export default function MediaInspector({
  component: c,
  onChange
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);

  const [uploading, setUploading] = useState(false);

  const [error, setError] = useState("");

  const accept =
    c.type === "video"
      ? "video/mp4,video/webm"
      : c.type === "audio"
        ? "audio/mpeg,audio/wav"
        : "image/png,image/jpeg,image/gif,image/webp";

  async function upload(file: File) {
    setUploading(true);
    setError("");

    try {
      const response = await fetch("/api/media", {
        method: "POST",

        headers: {
          "Content-Type": "application/octet-stream"
        },

        body: file
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error ?? "Upload failed.");
      }

      const expectedType =
        c.type === "video"
          ? "video/"
          : c.type === "audio"
            ? "audio/"
            : "image/";

      if (!result.type.startsWith(expectedType)) {
        throw new Error(
          `Please select a valid ${expectedType.slice(0, -1)} file.`
        );
      }

      onChange({
        ...c,
        asset: result.filename
      });
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Unable to upload media."
      );
    } finally {
      setUploading(false);
    }
  }

  return (
    <section className="space-y-4 rounded-xl border p-4">
      <h3 className="font-semibold">Media</h3>

      {c.asset && (
        <div className="overflow-hidden rounded-lg border bg-slate-50 p-2">
          {c.type === "video" ? (
            <video
              src={`/api/media/${c.asset}`}
              controls
              className="max-h-48 w-full"
            />
          ) : c.type === "audio" ? (
            <audio
              src={`/api/media/${c.asset}`}
              controls
              className="w-full"
            />
          ) : (
            <img
              src={`/api/media/${c.asset}`}
              alt={c.alt}
              className="max-h-48 w-full object-contain"
            />
          )}
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        hidden
        accept={accept}
        onChange={(event) => {
          const file = event.target.files?.[0];

          if (file) {
            void upload(file);
          }

          event.target.value = "";
        }}
      />

      <button
        type="button"
        className="btn-secondary w-full gap-2"
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
      >
        <Upload size={16} />
        {uploading
          ? "Uploading…"
          : c.asset
            ? "Replace file"
            : "Upload file"}
      </button>

      {c.asset && (
        <button
          type="button"
          className="btn-danger w-full gap-2"
          onClick={() =>
            onChange({
              ...c,
              asset: null
            })
          }
        >
          <Trash2 size={15} />
          Remove media
        </button>
      )}

      {error && (
        <p role="alert" className="error-text">
          {error}
        </p>
      )}

      {"alt" in c && (
        <label className="property">
          Alternative text

          <input
            className="field"
            value={c.alt}
            maxLength={300}
            onChange={(event) =>
              onChange({
                ...c,
                alt: event.target.value
              })
            }
          />
        </label>
      )}

      {"height" in c && (
        <label className="property">
          Height (px)

          <input
            type="number"
            className="field"
            value={c.height}
            onChange={(event) =>
              onChange({
                ...c,
                height: Number(event.target.value)
              })
            }
          />
        </label>
      )}

      {"fit" in c && (
        <label className="property">
          Object fit

          <select
            className="field"
            value={c.fit}
            onChange={(event) =>
              onChange({
                ...c,
                fit: event.target.value as
                  | "cover"
                  | "contain"
                  | "fill"
              })
            }
          >
            <option value="cover">Cover</option>
            <option value="contain">Contain</option>
            <option value="fill">Fill</option>
          </select>
        </label>
      )}

      {c.type === "avatar" && (
        <>
          <label className="property">
            Avatar size: {c.size}px

            <input
              type="range"
              min={20}
              max={500}
              value={c.size}
              onChange={(event) =>
                onChange({
                  ...c,
                  size: Number(event.target.value)
                })
              }
            />
          </label>

          <label className="property">
            Shape

            <select
              className="field"
              value={c.shape}
              onChange={(event) =>
                onChange({
                  ...c,
                  shape: event.target.value as
                    | "circle"
                    | "rounded"
                    | "square"
                })
              }
            >
              <option value="circle">Circle</option>
              <option value="rounded">Rounded</option>
              <option value="square">Square</option>
            </select>
          </label>
        </>
      )}

      {c.type === "video" && (
        <>
          {(
            [
              "controls",
              "autoplay",
              "muted",
              "loop"
            ] as const
          ).map((field) => (
            <label
              key={field}
              className="check capitalize"
            >
              <input
                type="checkbox"
                checked={c[field]}
                onChange={(event) =>
                  onChange({
                    ...c,
                    [field]: event.target.checked
                  })
                }
              />
              {field}
            </label>
          ))}

          <p className="text-xs text-slate-500">
            Browsers may block autoplay unless the video is
            muted.
          </p>
        </>
      )}

      {c.type === "audio" && (
        <label className="check">
          <input
            type="checkbox"
            checked={c.loop}
            onChange={(event) =>
              onChange({
                ...c,
                loop: event.target.checked
              })
            }
          />
          Loop audio
        </label>
      )}

      <p className="text-xs text-slate-400">
        Images: 10 MB maximum.
        <br />
        Video and audio: 50 MB maximum.
      </p>
    </section>
  );
}
