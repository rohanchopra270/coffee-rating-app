"use client";

import type { PeriodFilter } from "@/lib/period-filter";
import { Chip } from "./chip";

export function PeriodPicker({
  value,
  onChange,
}: {
  value: PeriodFilter;
  onChange: (next: PeriodFilter) => void;
}) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">Time period</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Chip active={value.kind === "all"} onClick={() => onChange({ kind: "all" })}>
          All time
        </Chip>
        <Chip active={value.kind === "week"} onClick={() => onChange({ kind: "week" })}>
          This week
        </Chip>
        <Chip active={value.kind === "month"} onClick={() => onChange({ kind: "month" })}>
          This month
        </Chip>
        <Chip active={value.kind === "lastMonth"} onClick={() => onChange({ kind: "lastMonth" })}>
          Last month
        </Chip>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <label htmlFor="specific-month" className="text-xs text-muted">
          Specific month
        </label>
        <input
          id="specific-month"
          type="month"
          value={value.kind === "specificMonth" ? value.month : ""}
          onChange={(e) => {
            if (e.target.value) onChange({ kind: "specificMonth", month: e.target.value });
          }}
          className="rounded-lg border border-border bg-surface-sunken px-2 py-1 text-xs text-foreground"
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted">Custom range</span>
        <input
          type="date"
          aria-label="From date"
          value={value.kind === "range" ? value.from : ""}
          onChange={(e) => {
            if (!e.target.value) return;
            const to = value.kind === "range" ? value.to : e.target.value;
            onChange({ kind: "range", from: e.target.value, to });
          }}
          className="rounded-lg border border-border bg-surface-sunken px-2 py-1 text-xs text-foreground"
        />
        <span className="text-xs text-muted">to</span>
        <input
          type="date"
          aria-label="To date"
          value={value.kind === "range" ? value.to : ""}
          onChange={(e) => {
            if (!e.target.value) return;
            const from = value.kind === "range" ? value.from : e.target.value;
            onChange({ kind: "range", from, to: e.target.value });
          }}
          className="rounded-lg border border-border bg-surface-sunken px-2 py-1 text-xs text-foreground"
        />
      </div>
    </div>
  );
}
