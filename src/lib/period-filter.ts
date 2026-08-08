// Spec #map "Filters" / #feed: relative presets (This week/This month/Last
// month), a specific month picker, and a custom date range. Applies to
// entries only — wishlist items have no logged_date (spec #wishlist).
export type PeriodFilter =
  | { kind: "all" }
  | { kind: "week" }
  | { kind: "month" }
  | { kind: "lastMonth" }
  | { kind: "specificMonth"; month: string } // "YYYY-MM"
  | { kind: "range"; from: string; to: string }; // "YYYY-MM-DD" each

export type DateRange = { from: string | null; to: string | null };

function formatLocalDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function periodToDateRange(filter: PeriodFilter, now: Date = new Date()): DateRange {
  switch (filter.kind) {
    case "all":
      return { from: null, to: null };

    case "week": {
      const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7);
      return { from: formatLocalDate(from), to: formatLocalDate(now) };
    }

    case "month": {
      const from = new Date(now.getFullYear(), now.getMonth(), 1);
      return { from: formatLocalDate(from), to: formatLocalDate(now) };
    }

    case "lastMonth": {
      const from = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const to = new Date(now.getFullYear(), now.getMonth(), 0); // day 0 = last day of previous month
      return { from: formatLocalDate(from), to: formatLocalDate(to) };
    }

    case "specificMonth": {
      const [y, m] = filter.month.split("-").map(Number);
      if (!y || !m) return { from: null, to: null };
      const from = new Date(y, m - 1, 1);
      const to = new Date(y, m, 0);
      return { from: formatLocalDate(from), to: formatLocalDate(to) };
    }

    case "range":
      // Swap if entered backwards rather than silently returning nothing.
      return filter.from <= filter.to
        ? { from: filter.from, to: filter.to }
        : { from: filter.to, to: filter.from };
  }
}

export function periodLabel(filter: PeriodFilter): string {
  switch (filter.kind) {
    case "all":
      return "All time";
    case "week":
      return "This week";
    case "month":
      return "This month";
    case "lastMonth":
      return "Last month";
    case "specificMonth": {
      const [y, m] = filter.month.split("-").map(Number);
      if (!y || !m) return "Invalid month";
      return new Date(y, m - 1, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });
    }
    case "range":
      return `${filter.from} – ${filter.to}`;
  }
}

// URL search param encoding: `period` names the kind, `periodValue` carries
// the one piece of state a preset doesn't need (a month, or "from,to").
export function parsePeriodParams(params: { period?: string; periodValue?: string }): PeriodFilter {
  const kind = params.period;

  if (kind === "specificMonth" && params.periodValue && /^\d{4}-\d{2}$/.test(params.periodValue)) {
    return { kind: "specificMonth", month: params.periodValue };
  }

  if (kind === "range" && params.periodValue) {
    const [from, to] = params.periodValue.split(",");
    if (from && to) return { kind: "range", from, to };
  }

  if (kind === "week" || kind === "month" || kind === "lastMonth") {
    return { kind };
  }

  return { kind: "all" };
}

export function periodToParams(filter: PeriodFilter): { period: string; periodValue: string } {
  switch (filter.kind) {
    case "specificMonth":
      return { period: "specificMonth", periodValue: filter.month };
    case "range":
      return { period: "range", periodValue: `${filter.from},${filter.to}` };
    default:
      return { period: filter.kind, periodValue: "" };
  }
}
