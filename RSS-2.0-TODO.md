# RSS 2.0 support

Reviewed against [RSS 2.0.11](https://www.rssboard.org/rss-specification). Optional reader features and application limits do not by themselves establish a spec violation. Atom and other namespace extensions require their own review.

## Implemented in code

- [x] Accept feeds with zero items.
- [x] Distinguish description-only items without GUIDs, links or titles using a content-based identity. Publishers that change content without providing a stable identifier can cause a new item to appear. Existing description-only items may be imported again after this change.
- [x] Refresh publisher-owned item fields in manual and bulk refresh paths, while retaining user read, saved and board state. Publisher fields absent from the latest feed are cleared.
- [x] Use a GUID as an article link only when `isPermaLink` permits it and the value is a valid HTTP(S) URL; GUIDs remain deduplication identifiers.
- [x] Store publisher publication dates separately from first-seen dates. An absent or invalid feed date falls back to an explicit `YYYY-MM-DD` date in a `/blog/` URL slug; otherwise first-seen is used for ordering and labeled “Added”. Existing dates cannot be reliably classified, so legacy rows are labeled as added until refreshed.
- [x] Decode UTF-8, UTF-16 and supported declared legacy encodings. BOM takes precedence, followed by XML declaration, HTTP charset and UTF-8; malformed or unsupported encoding is rejected.
- [x] Preserve author, multiple categories and taxonomy domains, comment links, source attribution, and enclosure URL, type and length. The reader displays these and offers a link to an enclosure; it does not embed a media player.
- [x] Preserve channel language, copyright, image URL, TTL and skip hints; show available description, website, language and copyright in source details.
- [x] Keep the 10 MiB and 500-item limits, report oversized feeds and show a persistent source warning when a feed exceeds 500 items.
- [x] Add parser fixtures and mocked persistence tests for empty feeds, identities, GUIDs, dates, encoding, metadata, rendering and refresh state preservation.

The local database migration was confirmed applied. Real PostgreSQL integration tests exercise account isolation, empty feeds, manual and worker refresh, state preservation, encodings, metadata and category queries with isolated test records. Mocked feed downloads avoid depending on external services.

## Remaining work

- [x] Verify manual and bulk refresh against PostgreSQL, including two-account isolation and preservation of read, saved and board state.
- [x] Add a repeatable database-backed integration test for empty feeds, encodings, enclosure metadata, changed and removed fields, and refresh. Google sign-in and browser interactions are not exercised by this test.
- [x] Add an optional local automatic refresh worker respecting TTL and UTC skip hints; manual refresh bypasses these hints. Run `pnpm refresh:worker you@example.com` while PostgreSQL is running. A hosted scheduler has not been configured.
- [x] Render channel images through the image proxy and support category filtering.
- [x] Provide native inline audio and video controls with external links for enclosures.

## Follow-up verification

- [ ] Run a browser-based end-to-end check with a signed-in Google account, including visual checks for source images, category filtering and media playback. The database-backed tests use mocked authentication and feed responses.

## Deliberate product decisions

- Do not implement rssCloud until automatic refresh and a supported provider justify its operational complexity.
- Do not render publisher `textInput` forms or PICS ratings; channel administrative fields not used by the reader remain ignored. These optional elements are not required for ordinary reading.
- Keep HTTP(S)-only link handling and public-address checks for server-side downloads. Continue sanitizing publisher HTML before display.
- `content:encoded` remains supported as a common RSS extension; it is not a core RSS 2.0 field.
