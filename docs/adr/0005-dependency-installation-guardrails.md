# ADR-0005: Dependency installation guardrails

- Status: Accepted
- Date: 2026-11-22

## Context

Dependency installation executes third-party metadata and may run package lifecycle scripts. Dependency upgrades also need to avoid unexpected trust downgrades and runtime mismatches.

## Decision

Use a one-day minimum release age, reject trust downgrades, keep the existing `undici-types@6.21.0` trust-policy exception whose integrity matches registry metadata, enforce declared Node engine compatibility, require explicit review of dependency build scripts, and save exact dependency versions.

## Consequences

New releases and install scripts require deliberate review, and installs fail early when the declared runtime does not match the project.
