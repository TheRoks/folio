/** Validate the browser-facing host and origin against the configured local app URL.
 * Next.js may construct request.nextUrl using an internal hostname instead of Host.
 */
export function localRequestAllowed(
  configuredUrl: string | undefined,
  host: string | null,
  origin: string | null,
): boolean {
  if (!configuredUrl || !host) return false;
  try {
    const expected = new URL(configuredUrl);
    if (
      expected.protocol !== 'http:' ||
      !['127.0.0.1', 'localhost'].includes(expected.hostname) ||
      expected.username ||
      expected.password
    )
      return false;
    if (host.toLowerCase() !== expected.host.toLowerCase()) return false;
    return !origin || origin === expected.origin;
  } catch {
    return false;
  }
}
