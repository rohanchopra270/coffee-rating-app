"use client";

import type { ReactNode } from "react";

export const CHIP_BASE =
  "inline-flex min-h-9 items-center rounded-full px-3.5 text-xs font-medium shadow-sm transition-colors";
export const CHIP_ACTIVE = "bg-foreground text-background";
export const CHIP_INACTIVE = "bg-surface-sunken text-foreground";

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
      className={`${CHIP_BASE} ${active ? CHIP_ACTIVE : CHIP_INACTIVE}`}
    >
      {children}
    </button>
  );
}
