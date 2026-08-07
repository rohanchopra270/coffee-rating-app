// Spec #design-system "Avatar fallback color": when a user hasn't uploaded a
// photo, their initials circle is colored by hashing their user id against
// the rating-ramp hues — stable per person, doesn't imply a rating.
const HUES = ["#C1432F", "#C77A2A", "#A8952C", "#5E8A3E"]; // rust, amber, olive, moss

export function avatarColorForId(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return HUES[hash % HUES.length];
}

export function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
