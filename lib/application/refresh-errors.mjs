// Store a small, stable classification rather than remote response bodies or URLs.
export function classifyRefreshError(error) {
  const message = error instanceof Error ? error.message : String(error);
  if (/HTTP 404|HTTP 410/i.test(message)) return 'not_found';
  if (/HTTP 429/i.test(message)) return 'rate_limited';
  if (/HTTP 401|HTTP 403/i.test(message)) return 'access_denied';
  if (/JSON Feed.*not supported/i.test(message)) return 'json_feed';
  if (/valid JSON Feed/i.test(message)) return 'invalid_json_feed';
  if (/unsupported or invalid text encoding/i.test(message)) return 'encoding';
  if (/valid RSS, Atom, or JSON Feed|valid RSS or Atom/i.test(message)) return 'invalid_feed';
  if (/timed out/i.test(message)) return 'timeout';
  if (/resolve the host|ENOTFOUND|EAI_AGAIN/i.test(message)) return 'dns';
  if (/larger than 10 MiB/i.test(message)) return 'too_large';
  if (/HTTP 5\d\d/i.test(message)) return 'server_error';
  return 'other';
}
export const refreshErrorMessages = {
  not_found:
    'The feed address was not found. It may have moved or been removed; check the publisher’s current feed URL.',
  rate_limited: 'The publisher is limiting requests. Try again later.',
  access_denied:
    'The publisher refused access. The feed may require authentication or block automated requests.',
  json_feed: 'Folio supports JSON Feed now. Refresh this source to try loading it again.',
  invalid_json_feed:
    'The response could not be read as JSON Feed 1.0 or 1.1. Check the source’s feed URL.',
  encoding:
    'The response could not be decoded. This may be a publisher response or a compatibility issue in Folio.',
  invalid_feed:
    'The response was not recognized as RSS, Atom, or JSON Feed. The address may have changed, or the format may not be supported.',
  timeout: 'The source took too long to respond. Try again later.',
  dns: 'The source’s hostname could not be resolved. This can be temporary or the domain may no longer exist.',
  too_large:
    'The feed is larger than Folio’s 10 MiB limit. Try a smaller feed from the same publisher.',
  server_error: 'The publisher’s server returned an error. Try again later.',
  other: 'The source could not be refreshed. Try again or check the feed address.',
};
