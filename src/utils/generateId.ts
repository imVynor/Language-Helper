/**
 * Simple unique ID generator using timestamp + random string.
 * Suitable for local-only use. If sync is added later, switch to UUIDs.
 */

export function generateId(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 8);
  return `${timestamp}-${random}`;
}
