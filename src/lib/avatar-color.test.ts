import { describe, expect, it } from "vitest";
import { avatarColorForId, initialsFor } from "./avatar-color";

const RAMP_HUES = ["#C1432F", "#C77A2A", "#A8952C", "#5E8A3E"];

describe("avatarColorForId", () => {
  it("only ever returns a rating-ramp hue", () => {
    for (let i = 0; i < 200; i++) {
      expect(RAMP_HUES).toContain(avatarColorForId(`user-${i}`));
    }
  });

  it("is stable for the same id", () => {
    const id = "aaaaaaaa-0000-4000-8000-000000000001";
    expect(avatarColorForId(id)).toBe(avatarColorForId(id));
  });

  it("distinguishes ids that differ only near the end", () => {
    // Real user ids are uuids sharing long prefixes, so a weak hash would
    // give everyone in a club the same colour.
    const a = avatarColorForId("aaaaaaaa-0000-4000-8000-000000000001");
    const b = avatarColorForId("aaaaaaaa-0000-4000-8000-000000000002");
    const c = avatarColorForId("aaaaaaaa-0000-4000-8000-000000000003");
    const d = avatarColorForId("aaaaaaaa-0000-4000-8000-000000000004");
    expect(new Set([a, b, c, d]).size).toBeGreaterThan(1);
  });

  it("spreads uuid-shaped ids across all four hues", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 64; i++) {
      seen.add(avatarColorForId(`aaaaaaaa-0000-4000-8000-${String(i).padStart(12, "0")}`));
    }
    expect(seen.size).toBe(RAMP_HUES.length);
  });

  it("handles an empty id without throwing", () => {
    expect(RAMP_HUES).toContain(avatarColorForId(""));
  });
});

describe("initialsFor", () => {
  it("takes first and last initials of a full name", () => {
    expect(initialsFor("Rohan Chopra")).toBe("RC");
    expect(initialsFor("Ada Beatrice Lovelace")).toBe("AL");
  });

  it("takes two letters from a single name", () => {
    expect(initialsFor("Sam")).toBe("SA");
  });

  it("handles a one-letter name", () => {
    expect(initialsFor("X")).toBe("X");
  });

  it("ignores surrounding and repeated whitespace", () => {
    expect(initialsFor("  Rohan   Chopra  ")).toBe("RC");
  });

  it("falls back to '?' for an empty or blank name", () => {
    expect(initialsFor("")).toBe("?");
    expect(initialsFor("   ")).toBe("?");
  });
});
