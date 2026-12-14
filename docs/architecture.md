# Architecture and domain language

Folio is a modular monolith. Keep domain rules independent of Next.js, PostgreSQL, and publisher formats. Application workflows define the operations they need; infrastructure adapters implement those operations at the system boundaries. A new bounded context does not imply a new service or database.

## Domain language

- **Subscription**: a user's decision to follow a publisher's RSS, Atom, or JSON Feed URL. The database table is currently named `feeds` for historical reasons.
- **Feed document**: publisher metadata and the collection of entries fetched during one refresh.
- **Article**: one publisher entry belonging to a subscription. Publisher fields can be refreshed; the reader's read and saved state belongs to Folio.
- **Folder**: a user's organization of subscriptions.
- **Board**: a user's collection of articles.
- **Reader preferences**: per-account choices that affect reading and navigation.

Use `Subscription` in domain and application code. Keep database and client contract names at their respective boundaries until a deliberate API/schema migration is made.

## Modules and dependencies

| Area                 | Responsibility                                                                             | Examples                                                                |
| -------------------- | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| `lib/domain`         | Stable domain types and rules. No framework, database, or publisher-format imports.        | `subscription.ts`, `preferences.ts`, `time-zone.ts`                     |
| `lib/application`    | User workflows expressed through injected dependencies. No HTTP or SQL.                    | `feed-ingestion.ts`, `import-subscriptions.ts`, `manage-preferences.ts` |
| `lib/contracts`      | Data shapes crossing application, infrastructure, and reader boundaries.                   | `reader.ts`, `publisher-feed.ts`, `opml.ts`                             |
| `lib/infrastructure` | Adapters for auth, HTTP, content formats, and PostgreSQL. Maps external data to contracts. | `publisher-feeds/*`, `opml/*`, `postgres/*`                             |
| `app`                | Next.js composition root, routes, pages, and reader presentation.                          | `app/api/**`, `app/(reader)/**`, `app/_features/reader/**`              |
| `scripts`            | Scheduled and operator entry points. Compose application workflows with adapters.          | `refresh-worker.mjs`, `refresh-all.mjs`                                 |

The dependency direction is:

- `application` → `domain` and `contracts`
- `infrastructure` → application contracts and domain primitives
- `app` / `scripts` → application workflows and infrastructure adapters (composition)

Application workflows never import infrastructure implementations. `app` and `scripts` wire concrete adapters into the workflows.

All runtime and operator connections use the PostgreSQL wire protocol through `DATABASE_URL`. Provider-specific connection URLs, including SSL and pooler parameters, stay in environment configuration; domain and application workflows do not depend on a provider SDK. The current adapter uses `node-postgres` because it supports the app's interactive transactions and transaction-scoped advisory locks. Refresh coordination uses expiring database leases so it also works through transaction-pooling endpoints.

Domain and application code should not import from `app`, Next.js, or a database driver. Keep SQL query services and transaction mechanics in `lib/infrastructure/postgres`; query services return contract/read-model data and do not need to construct write-side aggregates.

Keep Next.js route entry points and convention files at the `app` boundary. Group a bounded context's UI adapter under `app/_features/<context>` and import its public entry point from the route page. The underscore-prefixed folder is private to routing and does not add a URL segment. UI state in these folders is presentation state; domain rules and domain models remain in `lib/domain`.

Reader locations use explicit App Router pages under the `(reader)` route group for Today, All, Read later, sources, folders, boards, source management, and article overlays. The server `app/(reader)/layout.tsx` loads the account bootstrap inside a `Suspense` boundary and mounts the reader shell once. Next.js preserves this shared layout across sibling route navigation, so the sidebar, top bar, and reader state stay mounted. Route pages are URL slots; the reader controller derives the active view from the pathname, and `hooks/use-article-listing.ts` reloads only the article list through the account-scoped API. `app/_features/reader/server/load-reader-bootstrap.ts` loads authenticated collections, preferences, and timezone for the shared shell. `lib/infrastructure/postgres/queries/reader-article-detail.ts` supplies the article detail API. Cache Components and Partial Prefetching are enabled in `next.config.ts`; they improve prerendering and prefetch behavior, while the shared layout provides state preservation. The global root layout owns document metadata, fonts, and styles. `Reader` delegates state and event coordination to `hooks/use-reader-controller.ts` and renders the resulting model through `reader-workspace.tsx`.

The schedule handles routine publisher checks independently of reader navigation. The shared reader layout loads an account refresh revision alongside its source summaries. While visible, the client checks that revision through a read-only, account-scoped endpoint and reloads stored reader data when it changes. Open articles and dialogs defer the reload until the reader returns to the list. Article or source changes and changes to actionable refresh errors advance the revision in the same transaction. An unchanged publisher response updates the check timestamp alone.

## Important write rules

- Normalize a subscription URL once before duplicate checks or persistence. Fragments do not identify different HTTP resources.
- Refreshing a subscription writes publisher-owned article fields and refresh metadata atomically.
- Publisher URLs are shared source identities. A source may have multiple account-scoped subscriptions, while articles and reading state remain owned by each account.
- Refreshes preserve reader-owned article state, including read/saved flags and board membership.
- OPML import preserves existing subscriptions, avoids duplicate folders by name, and commits the import as one unit.
- Preference input is validated by the domain/application layer before persistence.

## Where to extend

- Add new subscription or refresh behavior to `lib/application/feed-ingestion.ts` and implement it through its injected store and feed-fetching dependencies.
- Add publisher wire-format parsing under `lib/infrastructure/publisher-feeds`; normalize into `PublisherFeed` there and keep ingestion policy in `lib/application/feed-ingestion.ts`.
- Keep PostgreSQL commands, stores, transactions, and read queries under `lib/infrastructure/postgres`, grouped by `commands`, `stores`, `persistence`, and `queries`.
- Add OPML import policy to `lib/application/import-subscriptions.ts`; keep transaction mechanics in its PostgreSQL store adapter.
- Add preference options to `lib/domain/preferences.ts`, including validation choices and defaults, then update the UI separately.
- Add article search or listing behavior under `lib/infrastructure/postgres/queries`, keeping SQL and presentation projections out of domain entities.
