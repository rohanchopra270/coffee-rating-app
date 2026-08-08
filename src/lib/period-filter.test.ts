import { describe, expect, it } from "vitest";
import {
  parsePeriodParams,
  periodLabel,
  periodToDateRange,
  periodToParams,
  type PeriodFilter,
} from "./period-filter";

// Wednesday, well clear of any month/year boundary.
const NOW = new Date(2026, 7, 12); // Aug 12 2026 (local)

describe("periodToDateRange", () => {
  it("returns an open range for 'all'", () => {
    expect(periodToDateRange({ kind: "all" }, NOW)).toEqual({ from: null, to: null });
  });

  it("covers the last 7 days for 'week'", () => {
    expect(periodToDateRange({ kind: "week" }, NOW)).toEqual({ from: "2026-08-05", to: "2026-08-12" });
  });

  it("covers month-to-date for 'month'", () => {
    expect(periodToDateRange({ kind: "month" }, NOW)).toEqual({ from: "2026-08-01", to: "2026-08-12" });
  });

  it("covers the full previous month for 'lastMonth'", () => {
    expect(periodToDateRange({ kind: "lastMonth" }, NOW)).toEqual({ from: "2026-07-01", to: "2026-07-31" });
  });

  it("handles 'lastMonth' across a year boundary", () => {
    const jan = new Date(2026, 0, 15); // Jan 2026
    expect(periodToDateRange({ kind: "lastMonth" }, jan)).toEqual({ from: "2025-12-01", to: "2025-12-31" });
  });

  it("resolves a specific month to its exact first/last day", () => {
    expect(periodToDateRange({ kind: "specificMonth", month: "2026-03" }, NOW)).toEqual({
      from: "2026-03-01",
      to: "2026-03-31",
    });
    // February in a leap year.
    expect(periodToDateRange({ kind: "specificMonth", month: "2028-02" }, NOW)).toEqual({
      from: "2028-02-01",
      to: "2028-02-29",
    });
    // February in a non-leap year.
    expect(periodToDateRange({ kind: "specificMonth", month: "2026-02" }, NOW)).toEqual({
      from: "2026-02-01",
      to: "2026-02-28",
    });
  });

  it("passes a custom range through unchanged when already in order", () => {
    expect(periodToDateRange({ kind: "range", from: "2026-01-01", to: "2026-01-15" }, NOW)).toEqual({
      from: "2026-01-01",
      to: "2026-01-15",
    });
  });

  it("swaps a custom range entered backwards instead of returning nothing", () => {
    expect(periodToDateRange({ kind: "range", from: "2026-01-15", to: "2026-01-01" }, NOW)).toEqual({
      from: "2026-01-01",
      to: "2026-01-15",
    });
  });

  it("returns an open range for a malformed specific month", () => {
    expect(periodToDateRange({ kind: "specificMonth", month: "not-a-month" }, NOW)).toEqual({
      from: null,
      to: null,
    });
  });
});

describe("periodLabel", () => {
  it("labels every preset", () => {
    expect(periodLabel({ kind: "all" })).toBe("All time");
    expect(periodLabel({ kind: "week" })).toBe("This week");
    expect(periodLabel({ kind: "month" })).toBe("This month");
    expect(periodLabel({ kind: "lastMonth" })).toBe("Last month");
  });

  it("formats a specific month as a human month/year", () => {
    expect(periodLabel({ kind: "specificMonth", month: "2026-03" })).toBe("March 2026");
  });

  it("formats a custom range as its two dates", () => {
    expect(periodLabel({ kind: "range", from: "2026-01-01", to: "2026-01-15" })).toBe(
      "2026-01-01 – 2026-01-15",
    );
  });
});

describe("param round-trip", () => {
  const cases: PeriodFilter[] = [
    { kind: "all" },
    { kind: "week" },
    { kind: "month" },
    { kind: "lastMonth" },
    { kind: "specificMonth", month: "2026-03" },
    { kind: "range", from: "2026-01-01", to: "2026-01-15" },
  ];

  it.each(cases)("survives encoding to params and back: %o", (filter) => {
    expect(parsePeriodParams(periodToParams(filter))).toEqual(filter);
  });

  it("falls back to 'all' for missing or garbage params", () => {
    expect(parsePeriodParams({})).toEqual({ kind: "all" });
    expect(parsePeriodParams({ period: "nonsense" })).toEqual({ kind: "all" });
    expect(parsePeriodParams({ period: "specificMonth", periodValue: "not-a-month" })).toEqual({
      kind: "all",
    });
    expect(parsePeriodParams({ period: "range", periodValue: "only-one-value" })).toEqual({ kind: "all" });
  });
});
