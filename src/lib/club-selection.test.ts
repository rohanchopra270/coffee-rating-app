import { describe, expect, it } from "vitest";
import { selectedClubIds, toggleClub } from "./club-selection";

describe("club selection", () => {
  it("has no clubs selected on My Map or All", () => {
    expect(selectedClubIds("mine")).toEqual([]);
    expect(selectedClubIds("all")).toEqual([]);
  });

  it("builds up and takes apart a selection", () => {
    expect(toggleClub("mine", "a")).toBe("a");
    expect(toggleClub("all", "a")).toBe("a");
    expect(toggleClub("a", "b")).toBe("a,b");
    expect(selectedClubIds("a,b")).toEqual(["a", "b"]);
    expect(toggleClub("a,b", "a")).toBe("b");
  });

  it("returns to My Map when the last club is unticked", () => {
    expect(toggleClub("a", "a")).toBe("mine");
  });
});
