import type { PeriodFilter } from "@/lib/period-filter";

export type EntrySummary = {
  id: string;
  clubId: string;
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
  clubId: string;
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

export type ClubOption = { id: string; name: string };

export type MapFilters = {
  club: string;
  minRating: number;
  maxRating: number;
  type: "all" | "coffee" | "pastry";
  period: PeriodFilter;
};
