/**
 * Decode one segment of the URL hash (e.g. the id in #/print/<id>).
 * Returns null for a malformed escape such as "%" instead of throwing,
 * so a bad link shows "not found" rather than a blank page.
 */
export function safeDecode(part: string): string | null {
  try {
    return decodeURIComponent(part);
  } catch {
    return null;
  }
}
