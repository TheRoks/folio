# ADR-0004: Reader data and browser hydration

- Status: Accepted
- Date: 2026-11-22

## Context

Reader data is private, uses PostgreSQL row-level security, and crosses a server-to-client boundary. Browser time zones and folder expansion preferences are unavailable to the server render. Initial server queries can also fail while the client API remains usable.

## Decision

Key private rows to the signed-in Better Auth user ID and run reads and writes with that user's PostgreSQL RLS context. Commit a new subscription and its first refresh atomically, and serialize PostgreSQL timestamps to ISO strings before returning data to client components. If the initial article-list query fails, render the reader and let its client request load the list.

Use the server-provided time zone when available; otherwise render a UTC snapshot and subscribe to the browser's IANA time zone with `useSyncExternalStore`. Read browser-only folder preferences through the same external-store hydration model instead of setting state from an effect. Folder navigation remains available from in-memory state when browser storage is unavailable.

## Consequences

Server and hydration markup begin from the same deterministic snapshot. Browser-only values update after hydration without an extra effect-driven state correction, and private reader data does not depend on client-side authorization.
