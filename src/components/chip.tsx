"use client";

import type { ReactNode } from "react";

export function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-3 py-1.5 text-xs font-medium shadow-sm transition-colors ${
        active ? "bg-foreground text-background" : "bg-surface-sunken text-foreground"
      }`}
    >
      {children}
    </button>
  );
}
