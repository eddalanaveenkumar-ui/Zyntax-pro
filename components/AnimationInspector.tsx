"use client";

import { Play, RotateCcw } from "lucide-react";

import {
  animationNames,
  defaultAnimation,
  type ComponentAnimation
} from "@/lib/design";

interface Props {
  componentKey: string;

  animation?: ComponentAnimation;

  onChange: (animation: ComponentAnimation) => void;
}

export default function AnimationInspector({
  componentKey,
  animation = defaultAnimation,
  onChange
}: Props) {
  function update(changes: Partial<ComponentAnimation>) {
    onChange({
      ...animation,
      ...changes
    });
  }

  function preview() {
    window.dispatchEvent(
      new CustomEvent("zyntax-preview-animation", {
        detail: componentKey
      })
    );
  }

  return (
    <details className="rounded-xl border bg-white">
      <summary className="cursor-pointer p-4 text-sm font-semibold">
        Animation
      </summary>

      <div className="space-y-4 border-t p-4">
        <label className="property">
          Animation type

          <select
            className="field"
            value={animation.name}
            onChange={(event) =>
              update({
                name: event.target
                  .value as ComponentAnimation["name"]
              })
            }
          >
            {animationNames.map((name) => (
              <option key={name} value={name}>
                {name
                  .replace(/([A-Z])/g, " $1")
                  .replace(/^./, (letter) =>
                    letter.toUpperCase()
                  )}
              </option>
            ))}
          </select>
        </label>

        {animation.name !== "none" && (
          <>
            <label className="property">
              Trigger

              <select
                className="field"
                value={animation.trigger}
                onChange={(event) =>
                  update({
                    trigger: event.target
                      .value as ComponentAnimation["trigger"]
                  })
                }
              >
                <option value="load">On page load</option>
                <option value="hover">On hover</option>
                <option value="click">On click</option>
              </select>
            </label>

            <label className="property">
              Duration: {animation.duration}ms

              <input
                type="range"
                className="accent-indigo-600"
                min={100}
                max={10000}
                step={100}
                value={animation.duration}
                onChange={(event) =>
                  update({
                    duration: Number(event.target.value)
                  })
                }
              />
            </label>

            <label className="property">
              Delay (ms)

              <input
                type="number"
                className="field"
                min={0}
                max={30000}
                step={100}
                value={animation.delay}
                onChange={(event) =>
                  update({
                    delay: Number(event.target.value)
                  })
                }
              />
            </label>

            <label className="property">
              Easing

              <select
                className="field"
                value={animation.easing}
                onChange={(event) =>
                  update({
                    easing: event.target
                      .value as ComponentAnimation["easing"]
                  })
                }
              >
                <option value="linear">Linear</option>
                <option value="ease">Ease</option>
                <option value="ease-in">Ease in</option>
                <option value="ease-out">Ease out</option>
                <option value="ease-in-out">
                  Ease in and out
                </option>
              </select>
            </label>

            <label className="check">
              <input
                type="checkbox"
                checked={animation.infinite}
                onChange={(event) =>
                  update({
                    infinite: event.target.checked
                  })
                }
              />
              Repeat forever
            </label>

            {!animation.infinite && (
              <label className="property">
                Repeat count

                <input
                  type="number"
                  className="field"
                  min={1}
                  max={100}
                  value={animation.repeat}
                  onChange={(event) =>
                    update({
                      repeat: Number(event.target.value)
                    })
                  }
                />
              </label>
            )}

            <button
              type="button"
              className="btn-primary w-full gap-2"
              onClick={preview}
            >
              <Play size={16} />
              Preview animation
            </button>
          </>
        )}

        <button
          type="button"
          className="btn-secondary w-full gap-2"
          onClick={() =>
            onChange({
              ...defaultAnimation
            })
          }
        >
          <RotateCcw size={15} />
          Reset animation
        </button>
      </div>
    </details>
  );
}
