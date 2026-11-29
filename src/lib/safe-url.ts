/**
 * Allow only http(s) absolute URLs for customer-supplied reference links.
 * Rejects javascript:, data:, and other schemes.
 */
export function isSafeHttpUrl(raw: string): boolean {
  return safeHttpUrl(raw) != null;
}

/** Returns a normalized http(s) href, or null if unsafe / unparseable. */
export function safeHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const u = new URL(trimmed);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    return u.href;
  } catch {
    return null;
  }
}
