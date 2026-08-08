"use client";

import { useCallback, useRef, type KeyboardEvent, type PointerEvent } from "react";
import { MAX_VALUE, MIN_VALUE, pctForValue, valueForOffset } from "@/lib/range-slider-geometry";

// Spec #map "Filters": "a dual-handle slider along the rust->amber->olive->
// moss gradient; drag either handle to set any min-max range."
export function DualRangeSlider({
  min,
  max,
  onChange,
}: {
  min: number;
  max: number;
  onChange: (next: { min?: number; max?: number }) => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const dragging = useRef<"min" | "max" | null>(null);

  const updateFromClientX = useCallback(
    (clientX: number) => {
      const track = trackRef.current;
      if (!track || !dragging.current) return;
      const rect = track.getBoundingClientRect();
      const v = valueForOffset(clientX - rect.left, rect.width);
      if (dragging.current === "min") {
        onChange({ min: Math.min(v, max) });
      } else {
        onChange({ max: Math.max(v, min) });
      }
    },
    [max, min, onChange],
  );

  // Flat, non-curried handlers reading `which` off a data attribute rather
  // than a factory like `startDrag(which) => (e) => {...}`: eslint's
  // react-hooks/refs rule can't prove a ref write inside a closure returned
  // from a function *called during render* is actually deferred, and flags
  // it even though it only runs later, on the real pointer event.
  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    const which = e.currentTarget.dataset.which as "min" | "max";
    dragging.current = which;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClientX(e.clientX);
  };
  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (dragging.current) updateFromClientX(e.clientX);
  };
  const handlePointerUp = () => {
    dragging.current = null;
  };

  const step = (which: "min" | "max", delta: number) => {
    if (which === "min") onChange({ min: Math.min(Math.max(MIN_VALUE, min + delta), max) });
    else onChange({ max: Math.max(Math.min(MAX_VALUE, max + delta), min) });
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const which = e.currentTarget.dataset.which as "min" | "max";
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      step(which, 1);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      step(which, -1);
    } else if (e.key === "Home") {
      e.preventDefault();
      if (which === "min") onChange({ min: MIN_VALUE });
      else onChange({ max: min });
    } else if (e.key === "End") {
      e.preventDefault();
      if (which === "max") onChange({ max: MAX_VALUE });
      else onChange({ min: max });
    }
  };

  const minPct = pctForValue(min);
  const maxPct = pctForValue(max);

  return (
    <div className="px-1 py-3">
      <div
        ref={trackRef}
        data-testid="rating-range-track"
        className="relative h-2 rounded-full"
        style={{ background: "linear-gradient(90deg,#C1432F,#C77A2A,#A8952C,#5E8A3E)" }}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      >
        <div className="absolute inset-y-0 left-0 rounded-l-full bg-surface/70" style={{ width: `${minPct}%` }} />
        <div
          className="absolute inset-y-0 right-0 rounded-r-full bg-surface/70"
          style={{ width: `${100 - maxPct}%` }}
        />
        <div
          data-which="min"
          role="slider"
          aria-label="Minimum rating"
          aria-valuemin={MIN_VALUE}
          aria-valuemax={MAX_VALUE}
          aria-valuenow={min}
          tabIndex={0}
          onPointerDown={handlePointerDown}
          onKeyDown={handleKeyDown}
          className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 touch-none cursor-pointer rounded-full border-2 border-background bg-foreground shadow outline-none"
          style={{ left: `${minPct}%` }}
        />
        <div
          data-which="max"
          role="slider"
          aria-label="Maximum rating"
          aria-valuemin={MIN_VALUE}
          aria-valuemax={MAX_VALUE}
          aria-valuenow={max}
          tabIndex={0}
          onPointerDown={handlePointerDown}
          onKeyDown={handleKeyDown}
          className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 touch-none cursor-pointer rounded-full border-2 border-background bg-foreground shadow outline-none"
          style={{ left: `${maxPct}%` }}
        />
      </div>
      <p className="mt-1 text-xs text-muted">
        {min} – {max}
      </p>
    </div>
  );
}
