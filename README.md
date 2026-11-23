# Folio

A personal RSS, Atom, and JSON Feed reader built with Next.js, React, PostgreSQL, and Better Auth. Feedly is a functional reference only.

## Status

Google sign-in and PostgreSQL integration have not yet been verified end to end against a running database and Google account. Do not connect automatic deployments or use the app for personal data until sign-in, sign-out, the reader flow, and isolation between two accounts have been verified. Authentication is enabled in local development and Vercel production when all required variables are present; Vercel preview deployments remain disabled. The database can be local or any reachable PostgreSQL provider.

## Local setup

Use Node.js 22.13 or newer and pnpm 12.21.0 (pinned by the `packageManager` field). The app uses the standard PostgreSQL connection URL from `DATABASE_URL`; it does not require a provider SDK. The schema requires PostgreSQL 15 or newer. Use the provider's recommended connection URL, including its SSL or pooler parameters. For serverless hosting, choose the provider's pooled URL when recommended. Set `DATABASE_POOL_MAX` to tune the per-process connection limit (default `5`).

1. Create `.env.local` using `.env.example`. Set `DATABASE_URL` to your PostgreSQL connection URL. For the optional local Docker database, create `.env.postgres.local` with `POSTGRES_DB=feeds`, `POSTGRES_USER=feeds`, and a strong `POSTGRES_PASSWORD`, then set `DATABASE_URL` to `postgresql://feeds:<URL-encoded-password>@127.0.0.1:55432/feeds`. If the Docker volume already exists, use its current password. The local compose database listens on `127.0.0.1:55432` and stores data in the `postgres-data` volume.
2. In `.env.local`, set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` to the credentials of a Google Web application OAuth client. Set `BETTER_AUTH_SECRET` to a random value of at least 32 characters (for example, `openssl rand -base64 32`). Keep these values private. Set `BETTER_AUTH_URL` to `http://127.0.0.1:3000`.
3. In Google Cloud, configure the OAuth consent screen and add the Google accounts you want to use as test users when the app is in testing. Set the authorized redirect URI to `http://127.0.0.1:3000/api/auth/callback/google` and, if required, the JavaScript origin to `http://127.0.0.1:3000`.
4. Run:

   ```sh
   pnpm install
   # Optional when using the bundled local database
   docker compose up -d
   pnpm db:migrate
   pnpm db:migrate:auth
   pnpm dev:local
   ```

5. Open http://127.0.0.1:3000 and sign in with Google. Use that address consistently rather than switching between `localhost` and `127.0.0.1`.

For Vercel production, set `DATABASE_URL`, `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_ID`, and `GOOGLE_CLIENT_SECRET` in the **Production** environment only. Set `BETTER_AUTH_URL` to the production domain and add `<BETTER_AUTH_URL>/api/auth/callback/google` as an authorized redirect URI on the Google OAuth client. Authentication is disabled on Vercel Preview deployments so preview hosts do not share the production OAuth callback or credentials.

`pnpm db:migrate` applies the reader schema transactionally and records migration markers so it can be retried. The database account must be allowed to create tables and schemas, create or grant the `authenticated` role, and run Better Auth's migration. Run `pnpm db:migrate` after pulling schema changes, then `pnpm db:migrate:auth` to create or update Better Auth's tables. Run `pnpm db:verify` to check connectivity and row isolation. Existing data created under the old `local-user` identity is not automatically transferred to a Google account. If a provider restricts role creation or grants, use its owner/admin connection for the initial migrations.

Vercel uses `pnpm build:vercel` as its Build Command. On Production deployments, that command applies pending reader migrations using the Production `DATABASE_URL` before running `pnpm build`; Preview deployments skip the migration. A migration failure fails the build and prevents that deployment from being released. Keep schema changes backward-compatible with the currently running app so production remains available while the deployment builds. GitHub Actions applies migrations to its disposable PostgreSQL database before building and never connects to the production Neon database.

For local Docker, `docker compose down` stops and removes the container without deleting the volume. `docker compose down -v` also deletes the database volume.

The app validates sessions on the server, sets the session user ID in each database transaction, and uses a restricted role with row-level policies for reader tables. The connection URL is private server configuration and must not use a `NEXT_PUBLIC_` prefix. Connecting to a hosted database does not make the app production ready; production authentication, deployment settings, and security still need a separate review.

## How to use

Sign in, choose **Add source**, and enter a direct RSS, Atom, or JSON Feed URL. Sources refresh automatically when you visit Today or All; opening a source or folder checks only its subscriptions. You can still request an immediate refresh from a source’s menu. Select an article to read the feed-provided text, mark it read/unread, save it for later, or add it to a board. The View control switches between Magazine, Cards, Article view and Title-only. Open your account menu at the bottom of the sidebar and select Preferences to set the start page, default layout and sort, read and navigation visibility, theme, article font and size, title-only density, and mark-as-read behavior. In Preferences → Mark as read you can enable marking loaded articles, scroll-based marking, N/P shortcuts, clickable unread counts, and age options for bulk marking. Automatic behaviors are off by default. The bulk control applies to the current view and filters, while the large button affects loaded articles only. These preferences are saved with your account in PostgreSQL and loaded when you open the reader. Existing preferences in this browser are imported once when the account does not yet have saved preferences; existing account settings take precedence. Folder expansion remains a browser-only preference. Article view loads full content as stories approach the viewport. Use the + controls in the sidebar to create folders and boards. Use **Import OPML** to preview and add subscriptions from a Feedly or other OPML file, or **Export OPML** to download your current subscriptions. Import keeps existing sources unchanged, skips duplicates, and uses the innermost category for nested folders. Files are limited to 2 MB and 1,000 unique feeds. Newly added sources are refreshed after import; failed refreshes can be retried from the source menu. Read status, saved articles, and boards are not included in OPML.

The public homepage at `/` introduces Folio. Use `/reader` to open the reader at the account’s preferred start page. Reader locations have shareable URLs: `/today`, `/all`, `/read-later`, `/sources/{id}/{name}`, `/folders/{id}/{name}`, `/boards/{id}/{name}`, and `/sources/manage`. Article overlays use `/articles/{id}/{title}?from={view-path}`. Collection IDs make each URL unique and stable; the human-readable name segment can change when an item is renamed.

Public product information is available at `/about`, `/contact`, and `/privacy`. `/llms.txt` gives product and agent-use guidance, `/sitemap.xml` lists public pages, and the homepage serves Markdown when requested with `Accept: text/markdown`.

## Implementation notes

See [docs/architecture.md](docs/architecture.md) for the domain vocabulary, module boundaries, and write invariants.

- Feed articles support formatted text, links, code blocks, tables, and images when the publisher includes them. Article previews use RSS media thumbnails, image enclosures, or embedded article images; stored articles with embedded images can show previews without another refresh. HTML is sanitized before display; images are fetched through a public-address-checked proxy. Some publishers supply excerpts only. Refresh a source to populate formatted content for previously imported articles; read and saved states are retained.
- Feeds are limited to 10 MiB and 500 items per refresh; sources exceeding the item limit show a warning. A missing publication date is displayed as an added date. Changing the content of an item without a GUID, link or title can change its identity; existing description-only items may be imported again after this upgrade. Refresh replaces publisher fields, including values removed by the publisher, while preserving read and saved status.
- Feed retrieval is on demand, restricted to public HTTP(S) addresses, and checks and pins DNS addresses on each request and redirect with time and size limits.
- Today uses the browser-local calendar day. Search and filters query the full library, and results load in pages of 50. Article bodies are fetched and sanitized when opened. Board deletion is not implemented.
- Cache Components provides a static loading shell while authentication and private reader data stay request-time. Article data is deliberately uncached because feed refreshes can also write directly to the database outside Next.js.
- Source details can show the publisher image through the image proxy. Use “Filter by category” to find matching articles across the active view. Audio and video enclosures have native playback controls and an external link.
- Failed refreshes appear under “Refresh issues” in the sidebar with an explanation and a retry control. Existing articles remain available; statuses clear on a successful refresh. Failures that occurred before status tracking was installed will appear after the next attempt.
- While the reader is open, Today and All automatically refresh sources that are due; opening a source or folder refreshes only its due sources. Saved articles and boards do not trigger source refreshes. The reader checks again every five minutes while visible and updates the active article list after a refresh completes. To keep sources refreshing while the reader is closed, run `pnpm refresh:worker you@example.com` in a separate terminal. That worker runs while the process and PostgreSQL are running. It checks every five minutes; the default refresh interval is one hour, publisher TTLs are honored with a 15-minute minimum, and RSS skip hours and days are interpreted in UTC. A failed source is retried after 30 minutes. The worker skips when another automatic refresh for the account holds its lock. Manual refresh ignores scheduling hints. This is a standalone worker, not a hosted scheduler.
- Run `pnpm format` to format the project and `pnpm format:check` to check formatting. Run `pnpm check` for formatting, linting, type checking, and the non-database test suites; run `pnpm build` to verify the production build. Individual suites are also available as `pnpm test:content`, `pnpm test:opml`, and `pnpm test:worker`. With a migrated PostgreSQL database configured in `.env.local`, `pnpm test:integration` uses randomly named test identities and removes their test records afterward.
