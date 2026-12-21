import { describe, expect, it } from "vitest";
import { matchesClubFilter } from "./coffee-data";

// Regression cover for the "beans disappear" bug: the Map/Feed club filter
// used to drop any row with no club shares from the "All" view. Because the
// entry wizard defaults to "My Map only" — and wishlist items are personal
// unless explicitly shared — that hid most of a user's own data everywhere
// except the My Map chip, which read as the app losing their beans.
describe("matchesClubFilter", () => {
  const CLUB_A = "club-a";
  const CLUB_B = "club-b";

  describe("'all' is a superset and never hides a row", () => {
    it("keeps personal rows that are shared to no club at all", () => {
      expect(matchesClubFilter([], "all")).toBe(true);
    });

    it("keeps club-shared rows", () => {
      expect(matchesClubFilter([CLUB_A], "all")).toBe(true);
      expect(matchesClubFilter([CLUB_A, CLUB_B], "all")).toBe(true);
    });
  });

  describe("'mine' is author-scoped at query level, so it filters nothing here", () => {
    it("keeps personal and shared rows alike", () => {
      expect(matchesClubFilter([], "mine")).toBe(true);
      expect(matchesClubFilter([CLUB_A], "mine")).toBe(true);
    });
  });

  describe("a specific club id narrows to rows shared with that club", () => {
    it("keeps a row shared to exactly that club", () => {
      expect(matchesClubFilter([CLUB_A], CLUB_A)).toBe(true);
    });

    it("keeps a multi-club row that includes that club", () => {
      expect(matchesClubFilter([CLUB_A, CLUB_B], CLUB_B)).toBe(true);
    });

    it("keeps rows shared to any of several chosen clubs", () => {
      expect(matchesClubFilter([CLUB_A], `${CLUB_A},${CLUB_B}`)).toBe(true);
      expect(matchesClubFilter([CLUB_B], `${CLUB_A},${CLUB_B}`)).toBe(true);
      expect(matchesClubFilter(["club-c"], `${CLUB_A},${CLUB_B}`)).toBe(false);
      expect(matchesClubFilter([], `${CLUB_A},${CLUB_B}`)).toBe(false);
    });

    it("drops a row shared only to a different club", () => {
      expect(matchesClubFilter([CLUB_B], CLUB_A)).toBe(false);
    });

    it("drops a personal row — it was never shared to any club", () => {
      expect(matchesClubFilter([], CLUB_A)).toBe(false);
    });
  });

  // The reported symptom, replayed end to end against the user's real data
  // shape: one club-shared entry plus two personal wishlist items.
  it("shows every row under 'all' after toggling through a club and back", () => {
    const rows = [
      { label: "Cappuccino", shares: [CLUB_A] },
      { label: "Elemental Collective wishlist", shares: [] as string[] },
      { label: "Starbucks wishlist", shares: [] as string[] },
    ];

    const visibleUnder = (filter: string) =>
      rows.filter((r) => matchesClubFilter(r.shares, filter)).map((r) => r.label);

    expect(visibleUnder("mine")).toHaveLength(3);
    expect(visibleUnder(CLUB_A)).toEqual(["Cappuccino"]);
    // Toggling back must restore all three, not just the club-shared one.
    expect(visibleUnder("all")).toHaveLength(3);
  });
});
