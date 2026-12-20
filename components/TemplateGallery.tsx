"use client";

import { useState } from "react";

import {
  builtInTemplates,
  templateCategories,
  type BuiltInTemplate,
  type TemplateCategory
} from "@/lib/templates";

export default function TemplateGallery({
  onInsert,
  onCreatePage
}: {
  onInsert: (template: BuiltInTemplate) => void;
  onCreatePage: (template: BuiltInTemplate) => void;
}) {
  const [category, setCategory] = useState<
    "All" | TemplateCategory
  >("All");
  const [search, setSearch] = useState("");

  const filtered = builtInTemplates.filter((template) => {
    if (
      category !== "All" &&
      template.category !== category
    ) {
      return false;
    }

    const text =
      `${template.name} ${template.description} ${template.category}`.toLowerCase();

    return text.includes(search.toLowerCase());
  });

  return (
    <div className="space-y-3">
      <input
        className="field py-1.5 text-xs"
        placeholder="Search templates..."
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />

      <div className="flex flex-wrap gap-1">
        {templateCategories.map((item) => (
          <button
            key={item}
            type="button"
            className={[
              "rounded-full border px-2 py-0.5 text-[10px] font-medium",
              category === item
                ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                : "border-slate-200 text-slate-500 hover:bg-slate-50"
            ].join(" ")}
            onClick={() => setCategory(item)}
          >
            {item}
          </button>
        ))}
      </div>

      <div className="space-y-2">
        {filtered.map((template) => (
          <div
            key={template.id}
            className="rounded-lg border bg-white p-2.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-slate-800">
                  {template.name}
                </div>
                <div className="text-[10px] uppercase tracking-wide text-indigo-500">
                  {template.category}
                </div>
              </div>
            </div>

            <p className="mt-1 text-[11px] leading-4 text-slate-500">
              {template.description}
            </p>

            <div className="mt-2 flex gap-1.5">
              <button
                type="button"
                className="btn-small flex-1"
                aria-label={`Insert ${template.name}`}
                onClick={() => onInsert(template)}
              >
                Insert
              </button>

              <button
                type="button"
                className="btn-small flex-1"
                aria-label={`Create page from ${template.name}`}
                onClick={() => onCreatePage(template)}
              >
                New page
              </button>
            </div>
          </div>
        ))}

        {filtered.length === 0 && (
          <p className="text-xs text-slate-400">
            No matching templates.
          </p>
        )}
      </div>
    </div>
  );
}
