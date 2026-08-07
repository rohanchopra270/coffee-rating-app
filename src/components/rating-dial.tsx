"use client";

import { useCallback, useRef, type KeyboardEvent, type PointerEvent } from "react";
import { ratingColor } from "@/lib/rating-color";

// Arc-shaped 1-10 slider, spec #beans "Rating dial": dragged along a curved
// track, stroke color sweeps along the rating ramp as the value increases,
// score shown as a plain number under the arc. 270° sweep with a gap at the
// bottom, values increasing clockwise from lower-left (1) to lower-right (10).
const START_ANGLE = 135;
const SWEEP = 270;
const SIZE = 220;
const CENTER = SIZE / 2;
const RADIUS = 90;
const STROKE = 14;

function polarToCartesian(deg: number) {
  const rad = (deg * Math.PI) / 180;
  return { x: CENTER + RADIUS * Math.cos(rad), y: CENTER + RADIUS * Math.sin(rad) };
}

function describeArc(startDeg: number, endDeg: number) {
  const start = polarToCartesian(startDeg);
  const end = polarToCartesian(endDeg);
  const largeArc = endDeg - startDeg <= 180 ? 0 : 1;
  return `M ${start.x} ${start.y} A ${RADIUS} ${RADIUS} 0 ${largeArc} 1 ${end.x} ${end.y}`;
}

function angleForValue(v: number) {
  return START_ANGLE + ((v - 1) / 9) * SWEEP;
}

function valueForAngle(deg: number) {
  let a = deg;
  while (a < START_ANGLE) a += 360;
  while (a > START_ANGLE + 360) a -= 360;
  const clamped = Math.min(Math.max(a, START_ANGLE), START_ANGLE + SWEEP);
  return Math.round(1 + ((clamped - START_ANGLE) / SWEEP) * 9);
}

export function RatingDial({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);

  const setFromPoint = useCallback(
    (clientX: number, clientY: number) => {
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      const x = (clientX - rect.left) * (SIZE / rect.width) - CENTER;
      const y = (clientY - rect.top) * (SIZE / rect.height) - CENTER;
      const deg = (Math.atan2(y, x) * 180) / Math.PI;
      onChange(valueForAngle(deg < 0 ? deg + 360 : deg));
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
      onChange(Math.min(10, value + 1));
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      onChange(Math.max(1, value - 1));
    } else if (e.key === "Home") {
      e.preventDefault();
      onChange(1);
    } else if (e.key === "End") {
      e.preventDefault();
      onChange(10);
    }
  };

  const color = ratingColor(value);
  const handlePos = polarToCartesian(angleForValue(value));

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
