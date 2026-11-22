# ADR-0001: Authentication runtime and diagnostics

- Status: Accepted
- Date: 2026-11-22

## Context

Google authentication needs database configuration and a public origin that matches the browser request. Local development and Vercel production are supported; preview deployments remain unauthenticated. Next.js may expose an internal hostname through its URL object, so local origin checks use the incoming host header. OAuth failures can contain credentials or provider response details that should not enter logs.

## Decision

Enable authentication only in supported runtimes with all required configuration. For local requests, validate the configured loopback URL against the request host and origin. Local startup may compare the active Google credentials with `.env.local`, but logs only the comparison result. Diagnostic and authorization-code failure logs emit only status and allowlisted error codes; the diagnostic uses an intentionally invalid code and never prints the raw provider response.

## Consequences

Preview environments do not accidentally accept OAuth traffic. Operators can distinguish common credential, redirect, and network failures without exposing secrets or untrusted provider text.
