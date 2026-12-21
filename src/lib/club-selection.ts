// The Map and Feed `club` filter: "mine", "all", or one or more club ids
// joined with commas, which is also how it appears in the URL.

export function selectedClubIds(filter: string): string[] {
  return filter === "mine" || filter === "all" ? [] : filter.split(",").filter(Boolean);
}

/** Unticking the last club goes back to My Map, the opening view. */
export function toggleClub(filter: string, clubId: string): string {
  const selected = selectedClubIds(filter);
  const next = selected.includes(clubId)
    ? selected.filter((id) => id !== clubId)
    : [...selected, clubId];
  return next.join(",") || "mine";
}
