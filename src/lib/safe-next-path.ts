/**
 * Reduces a caller-supplied `next` value to a path on this site, or "/".
 *
 * The value comes from a link anyone can craft, and browsers read "//host" and
 * "/\host" as another origin, so checking for a leading slash isn't enough.
 * Resolving it the way a browser would and comparing origins is.
 */
export function safeNextPath(next: string | null): string {
  if (!next?.startsWith("/")) return "/";
  const base = "http://internal.invalid";
  try {
    const url = new URL(next, base);
    const path = url.pathname + url.search + url.hash;
    // Dot segments can normalise into a leading "//" ("/.//host").
    return url.origin === base && !path.startsWith("//") ? path : "/";
  } catch {
    return "/";
  }
}
