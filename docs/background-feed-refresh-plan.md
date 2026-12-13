# Background feed refresh plan

## Goal

When a reader opens Folio, show the articles already in PostgreSQL immediately. Check publishers while the reader is closed. When two accounts follow the same normalized feed URL, fetch and parse it once per refresh cycle, then deliver the result to both accounts.

## 1. Share publisher fetches across accounts

Today, `feeds`, article rows, and refresh locks are account-scoped. Add a server-only publisher source record keyed by the existing normalized subscription URL. Preserve the scheme, path, and query string. A query may identify a private feed, so keep URLs and HTTP validators out of scheduler responses and logs. Backfill a source reference for every existing subscription, preserving subscription IDs, article IDs, custom titles, folders, read and saved flags, and board membership. Attach new subscriptions and OPML imports through the same normalization and upsert path.

- Store `next_check_at`, publisher polling hints, HTTP validators, the last check outcome, and lease state once per source. Index the due time and subscription-to-source lookup. Use the existing 60-minute default, 15-minute minimum, RSS skip rules, and 30-minute failure retry. A source with no subscribers drops out of polling.
- Claim the oldest due sources in small batches with expiring, token-checked PostgreSQL leases. Commit the claims before opening network connections. Apply a hard deadline across DNS, redirects, and response reads, cap concurrency, and leave work that does not fit the run budget due for a later run. A worker whose lease has expired cannot publish a stale result.
- Reuse the existing publisher parsers, sanitization, and public-address checks. Use `ETag` and `Last-Modified` when the publisher supports them, scoped to the resource that issued them. A `304` advances the source check time without parsing or rewriting articles. When a publisher returns an unchanged `200`, compare a stable digest before doing article work.
- Persist a changed, parsed feed once as a versioned snapshot with pending deliveries. Apply versions in order per subscription with batched account-scoped upserts that skip unchanged rows. Update publisher fields and the applied version in the same transaction, preserving reader-owned fields and existing article identity rules. Retain the latest snapshot for new subscribers and keep any older version still needed for delivery. Retry an interrupted delivery from its saved version without another publisher fetch. Track a stuck delivery independently of publisher failures so other accounts can continue.
- Use the same source lease for scheduled runs, manual refresh, and the operator scripts. A new subscription can use the latest usable snapshot immediately. For a new URL added individually, save the subscription and its first-check work before replying, then attempt a bounded refresh after the response. For OPML, enqueue new URLs in the import transaction and let the schedule drain the batch. A manual retry can request an early check, joins any active check, and is rate-limited per source.

A source lease prevents concurrent duplicate fetches. A crash between receiving a publisher response and saving the snapshot can require another HTTP request after the lease expires. Replaying a saved snapshot is idempotent and uses no publisher request.

## 2. Run one schedule on Vercel Hobby

- Add one static entry under `schedules` in `vercel.json` using `*/30 * * * *` in UTC. Point it at a dedicated Next.js `POST` route such as `/api/internal/feed-refresh`. Require the production `CRON_SECRET` bearer token and a production environment check before claiming any work. Use an isolated database for preview validation.
- Run bounded batches in the route and record aggregate counts and timings for due sources, responses, deliveries, failures, and oldest outstanding work. The next tick resumes pending work. An individual publisher failure leaves its cached articles available and allows other sources to proceed.
- A half-hour schedule runs up to 1,488 times in a 31-day month. Hobby allows 5,000 runs per team per month and starts each scheduled run within a 15-minute window under normal operation. One tick checks eligibility, and each publisher keeps its own polling cadence. Use the first week to compare Neon compute, run duration, and backlog age with normal use before changing the interval.

[Vercel Schedules limits](https://vercel.com/docs/schedules/limits) · [Path targets and authentication](https://vercel.com/docs/schedules/handle-runs) · [Delivery, environments, and retries](https://vercel.com/docs/schedules/concepts)

## 3. Make the reader feel ready on arrival

Remove automatic publisher checks from opening a view, switching tabs, and the browser timer. Keep the existing app shell and genuine list-loading states. Include the account’s revision in the initial response and check it on focus and at most every 15 minutes while visible. Use a lightweight, authenticated endpoint and coalesce repeated focus events. Reload the relevant data only after a revision changes. Advance the revision when delivered articles or an actionable source issue changes. A healthy check with unchanged publisher content should produce no list reload or notification.

| Reader state                          | What Folio shows                                                                                                                                                                                                                               |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Returning reader with stored articles | Render the list, unread counts, and navigation from PostgreSQL. Remove the routine “Checking sources” indicator from the top bar.                                                                                                              |
| New articles arrive while reading     | If new articles match the current view and filters, show a quiet “Show new articles” button near the list header. Keep the scroll position, loaded pages, keyboard focus, and open article steady until the reader chooses to update the list. |
| Newly followed source                 | Show “Waiting for the first check” in that source’s empty view. Switch to its articles, a genuine empty state after a successful check, or a retry action on failure.                                                                          |
| Source details                        | Use a muted “Last checked” timestamp from the last successful publisher check, including `304` responses. Update account-specific article and issue state after delivery.                                                                      |
| Source check failed                   | Keep stored articles visible. Show the actionable warning with “Try again” on the affected source and retain its entry under the existing Refresh issues group.                                                                                |
| Reader requests a refresh             | Put the pending state on that source’s control. Give a brief result there when the check finishes.                                                                                                                                             |
| Signed-out visitor                    | Keep the sign-in page focused on entering Folio. If it mentions refresh, use one line of product copy about feeds updating in the background.                                                                                                  |

Use the existing muted text and indigo action treatments. Make the new-articles button reachable by keyboard and touch, announce it once when it appears, and keep it available on narrow screens in both themes.

## Delivery order and verification

1. **Shared source storage and ingestion.** Add a backward-compatible migration. Rewire manual refresh, source creation, OPML, and the local worker to the shared source workflow. Verify two accounts on the same URL produce one outbound publisher request and each receives the result with its own reader state intact. Cover distinct query strings, overlapping workers, `304`, unchanged `200`, interrupted delivery, and unsubscribing during fan-out in the database integration suite.
2. **Scheduled route and reader behavior.** Add the route and test its authorization and time budget against a disposable database. Switch reader navigation from refreshing publishers to reading PostgreSQL, and verify the source states and new-articles control on desktop and mobile, in both themes, with keyboard navigation. Leave the existing automatic route available for previously loaded clients during the rollout and have it use the same shared workflow.
3. **Production activation.** Set the production secret, deploy the static schedule, run it once from the Vercel dashboard, and confirm the next recurring run. With the browser closed, verify that a known due source is checked and publishes its result before reopening the reader. Check run counts, Neon compute, and backlog age. The dashboard can pause the schedule without a redeploy if needed. Keep the schema additive so a rollback can still read existing data.

Run the repository checks, PostgreSQL integration tests, and production build before enabling the schedule.
