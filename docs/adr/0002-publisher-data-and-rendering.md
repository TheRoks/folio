# ADR-0002: Publisher data and rendering boundaries

- Status: Accepted
- Date: 2026-11-22

## Context

Publisher feeds are untrusted and inconsistent. Their URLs, article HTML, images, dates, and declared character encodings cross the network and are rendered in a browser.

## Decision

Accept bounded HTTP(S) subscription and media URLs without embedded credentials. Remove URL fragments when normalizing subscription identity because fragments are not sent in HTTP requests. Store original article HTML separately from the legacy text body, sanitize it on the server, allow only the reader's supported markup, and route images through the URL-validated image proxy.

Keep publisher-provided publication time separate from first-seen time because legacy dates cannot reliably be attributed to the publisher. When a feed omits its date, use an explicit ISO date from a dated blog URL as a fallback and represent it at noon UTC to reduce calendar-day shifts. Decode feed bytes in this order: BOM, XML declaration, HTTP charset, then UTF-8.

## Consequences

Publisher markup cannot run directly in the browser, and feed media remains subject to the same URL checks as other remote requests. Reader recency can use first-seen time without inventing publisher metadata.
