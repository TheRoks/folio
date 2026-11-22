# ADR-0003: Background refresh coordination

- Status: Accepted
- Date: 2026-11-22

## Context

The reader refreshes sources while users browse, and the optional local worker can refresh the same account independently. Feeds can request a lower polling frequency or ask clients to skip selected UTC hours and days. One failed source should not block unrelated sources.

## Decision

Honor RSS refresh hints with a 60-minute default and a 15-minute minimum. Refresh only sources relevant to the active view and serialize automatic refresh requests per browser tab, retaining the latest requested view while a request is active. Coordinate account-level worker and route refreshes with expiring database leases because session advisory locks are not portable through transaction-pooling endpoints. Continue processing after an individual source fails and persist stable error classifications instead of remote response bodies or URLs.

## Consequences

Refresh work stays scoped and non-blocking for the reading view. A visible tab checks again on its next interval or visibility change, so it can observe work completed by the optional local worker. Concurrent processes avoid duplicate account refreshes, while temporary publisher failures remain isolated to their source.
