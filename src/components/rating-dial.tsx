"use client";

import { useCallback, useRef, type KeyboardEvent, type PointerEvent } from "react";
import {
  MAX_VALUE,
  MIN_VALUE,
  START_ANGLE,
  SWEEP,
  angleForValue,
  polarToCartesian,
  valueForPoint,
} from "@/lib/dial-geometry";
import { ratingColor } from "@/lib/rating-color";

// Arc-shaped 1-10 slider, spec #beans "Rating dial": dragged along a curved
// track, stroke color sweeps along the rating ramp as the value increases,
// score shown as a plain number under the arc. The angle maths lives in
// lib/dial-geometry.ts so it can be unit-tested without a DOM.
const SIZE = 220;
const CENTER = SIZE / 2;
const RADIUS = 90;
const STROKE = 14;

function point(deg: number) {
  return polarToCartesian(deg, CENTER, RADIUS);
}

function describeArc(startDeg: number, endDeg: number) {
  const start = point(startDeg);
  const end = point(endDeg);
  const largeArc = endDeg - startDeg <= 180 ? 0 : 1;
  return `M ${start.x} ${start.y} A ${RADIUS} ${RADIUS} 0 ${largeArc} 1 ${end.x} ${end.y}`;
}

export function RatingDial({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);

  const setFromPoint = useCallback(
    (clientX: number, clientY: number) => {
      const svg = svgRef.current;
      if (!svg) return;
      onChange(valueForPoint(clientX, clientY, svg.getBoundingClientRect(), SIZE));
    },
    [onChange],
  );

  const handlePointerDown = (e: PointerEvent<SVGSVGElement>) => {
    dragging.current = true;
    (e.target as Element).setPointerCapture(e.pointerId);
    setFromPoint(e.clientX, e.clientY);
  };
  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!dragging.current) return;
    setFromPoint(e.clientX, e.clientY);
  };
  const handlePointerUp = () => {
    dragging.current = false;
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      onChange(Math.min(MAX_VALUE, value + 1));
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      onChange(Math.max(MIN_VALUE, value - 1));
    } else if (e.key === "Home") {
      e.preventDefault();
      onChange(MIN_VALUE);
    } else if (e.key === "End") {
      e.preventDefault();
      onChange(MAX_VALUE);
    }
  };

  const color = ratingColor(value);
  const handlePos = point(angleForValue(value));

  return (
    <div className="flex flex-col items-center gap-2">
      <svg
        ref={svgRef}
        width={SIZE}
        height={SIZE}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        role="slider"
        aria-valuemin={1}
        aria-valuemax={10}
        aria-valuenow={value}
        aria-label="Rating"
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className="touch-none cursor-pointer outline-none"
      >
        <path
          d={describeArc(START_ANGLE, START_ANGLE + SWEEP)}
          fill="none"
          stroke="var(--color-border)"
          strokeWidth={STROKE}
          strokeLinecap="round"
        />
        <path
          d={describeArc(START_ANGLE, angleForValue(value))}
          fill="none"
          stroke={color}
          strokeWidth={STROKE}
          strokeLinecap="round"
        />
        <circle cx={handlePos.x} cy={handlePos.y} r={STROKE / 2 + 4} fill={color} stroke="#FBFAF7" strokeWidth={3} />
      </svg>
      <span className="text-3xl font-semibold text-foreground">{value}</span>
    </div>
  );
}
