import { describe, expect, it } from "vitest";
import { MIN_VISIBLE_MS, shouldShowBootSplash, splashRemainingMs } from "./boot-splash";

describe("shouldShowBootSplash", () => {
  it("covers the app's own screens, which is the whole point", () => {
    expect(shouldShowBootSplash("/")).toBe(true);
    expect(shouldShowBootSplash("/feed")).toBe(true);
    expect(shouldShowBootSplash("/profile")).toBe(true);
    expect(shouldShowBootSplash("/clubs")).toBe(true);
    expect(shouldShowBootSplash("/cafes/abc-123")).toBe(true);
    expect(shouldShowBootSplash("/entries/new")).toBe(true);
  });

  it("stays out of the pre-app screens — landing there is a sign-in, not a launch", () => {
    expect(shouldShowBootSplash("/login")).toBe(false);
    expect(shouldShowBootSplash("/signup")).toBe(false);
    expect(shouldShowBootSplash("/onboarding/profile")).toBe(false);
    expect(shouldShowBootSplash("/auth/confirm")).toBe(false);
  });

  it("stays off the welcome screen, which raises its own beans on submit", () => {
    expect(shouldShowBootSplash("/welcome")).toBe(false);
  });

  it("stays off the test harness, which mounts real components to assert against", () => {
    expect(shouldShowBootSplash("/dev-harness")).toBe(false);
  });

  it("matches on a path boundary, not a bare prefix", () => {
    // A route merely starting with the same letters is not a pre-app route.
    expect(shouldShowBootSplash("/loginary")).toBe(true);
    expect(shouldShowBootSplash("/welcomed")).toBe(true);
    // But a genuine child of one still is.
    expect(shouldShowBootSplash("/login/reset")).toBe(false);
  });
});

describe("splashRemainingMs", () => {
  it("holds the splash for the rest of the floor on a fast load", () => {
    expect(splashRemainingMs(0)).toBe(MIN_VISIBLE_MS);
    expect(splashRemainingMs(200)).toBe(MIN_VISIBLE_MS - 200);
  });

  it("adds nothing to a load that already took longer than the floor", () => {
    expect(splashRemainingMs(MIN_VISIBLE_MS)).toBe(0);
    expect(splashRemainingMs(MIN_VISIBLE_MS + 1000)).toBe(0);
  });

  it("falls back to the full floor if the clock reads implausibly", () => {
    expect(splashRemainingMs(Number.NaN)).toBe(MIN_VISIBLE_MS);
    expect(splashRemainingMs(-5)).toBe(MIN_VISIBLE_MS);
  });
});
