const MAX_LENGTH = 512;
const DEFAULT_NEXT = "/dashboard";

/**
 * Validates the `?next=` value used after login.
 *
 * Rules: it must be a local absolute path, not protocol-relative (`//evil`),
 * not contain a backslash (browsers may normalise `\` to `/`), and survive one
 * decode without turning into either of those. Anything else falls back to the
 * dashboard.
 */
export function safeNextPath(
  value: unknown,
  fallback: string = DEFAULT_NEXT,
): string {
  if (typeof value !== "string") return fallback;

  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_LENGTH) return fallback;
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return fallback;
  if (trimmed.includes("\\")) return fallback;

  let decoded: string;

  try {
    decoded = decodeURIComponent(trimmed);
  } catch {
    return fallback;
  }

  if (decoded.startsWith("//") || decoded.includes("\\")) return fallback;

  try {
    const url = new URL(decoded, "http://localhost");

    if (url.origin !== "http://localhost") return fallback;
    if (!url.pathname.startsWith("/")) return fallback;

    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
