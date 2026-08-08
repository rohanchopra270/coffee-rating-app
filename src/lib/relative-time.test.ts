import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { relativeTime } from "./relative-time";

const NOW = new Date("2026-08-08T12:00:00.000Z");
const ago = (ms: number) => new Date(NOW.getTime() - ms).toISOString();

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe("relativeTime", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("collapses the last few seconds to 'just now'", () => {
    expect(relativeTime(ago(0))).toBe("just now");
    expect(relativeTime(ago(3 * SECOND))).toBe("just now");
  });

  it("formats each unit", () => {
    expect(relativeTime(ago(30 * SECOND))).toBe("30s ago");
    expect(relativeTime(ago(5 * MINUTE))).toBe("5m ago");
    expect(relativeTime(ago(3 * HOUR))).toBe("3h ago");
    expect(relativeTime(ago(2 * DAY))).toBe("2d ago");
    expect(relativeTime(ago(14 * DAY))).toBe("2w ago");
    expect(relativeTime(ago(90 * DAY))).toBe("3mo ago");
    expect(relativeTime(ago(400 * DAY))).toBe("1y ago");
  });

  it("switches units at the boundaries", () => {
    expect(relativeTime(ago(59 * SECOND))).toBe("59s ago");
    expect(relativeTime(ago(60 * SECOND))).toBe("1m ago");
    expect(relativeTime(ago(59 * MINUTE))).toBe("59m ago");
    expect(relativeTime(ago(60 * MINUTE))).toBe("1h ago");
    expect(relativeTime(ago(23 * HOUR))).toBe("23h ago");
    expect(relativeTime(ago(24 * HOUR))).toBe("1d ago");
  });

  // Clock skew between the DB (created_at) and the browser is normal, so a
  // timestamp a little in the future must not render as a negative age.
  it("never renders a future timestamp as negative", () => {
    expect(relativeTime(new Date(NOW.getTime() + 5 * MINUTE).toISOString())).toBe("just now");
  });
});
