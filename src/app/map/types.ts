import type { PeriodFilter } from "@/lib/period-filter";

export type ClubOption = { id: string; name: string };

// clubs is empty for a personal-only entry ("My Map" only, not shared to
// any club) — spec #map "My Map".
export type EntrySummary = {
  id: string;
  clubs: ClubOption[];
  entryType: "coffee" | "pastry";
  itemName: string;
  rating: number;
  comment: string | null;
  photoUrl: string | null;
  loggedDate: string;
  authorName: string;
};

export type WishlistSummary = {
  id: string;
  clubs: ClubOption[];
  note: string | null;
  authorName: string;
};

export type CafeBean = {
  cafeId: string;
  name: string;
  lat: number;
  lng: number;
  entries: EntrySummary[];
  wishlist: WishlistSummary[];
  avgRating: number | null;
};

export type MapFilters = {
  club: string;
  minRating: number;
  maxRating: number;
  type: "all" | "coffee" | "pastry";
  period: PeriodFilter;
};
