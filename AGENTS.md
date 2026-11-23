<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Feeds project guidance

Folio is a personal RSS, Atom, and JSON Feed reader. It uses Next.js 16 App Router, React 19, TypeScript, PostgreSQL 15+, Better Auth, and pnpm 12.21.0. Use Node.js 22.13 or newer.

## Structure and boundaries

- `app/` is the Next.js composition and UI layer. Reader UI state lives under `app/_features/reader/`; API and route entry points stay under `app/api/` and `app/`.
- `lib/domain/` contains framework-free domain rules and types.
- `lib/application/` contains workflows with injected dependencies; keep HTTP, SQL, and infrastructure adapters out of this layer.
- `lib/contracts/` contains shapes shared across layers. `lib/infrastructure/` implements auth, publisher formats, HTTP, and PostgreSQL adapters.
- `db/migrations/` owns schema changes. `scripts/` contains operator and worker entry points. `tests/` uses Node's built-in test runner.

Read [docs/architecture.md](docs/architecture.md) for domain language, dependency direction, and write invariants. Read [README.md](README.md) for local setup, OAuth/database configuration, product behavior, and security limitations.

For UI work, follow [DESIGN.md](DESIGN.md) for the palette, typography, layout, and component rules.

Before editing, inspect `git status` and preserve existing staged, unstaged, and untracked work. Add business rules to the domain/application layers and keep SQL and provider-specific parsing at infrastructure boundaries. Keep database reads/writes account-scoped; publisher HTML is untrusted and must be sanitized before display. Do not add an AI/model dependency for ordinary reader behavior.

## Commands

Install with `corepack pnpm install --frozen-lockfile`. Run locally with `corepack pnpm dev` or `corepack pnpm dev:local`. Format and validate with `corepack pnpm format`, `corepack pnpm format:check`, `corepack pnpm lint`, `corepack pnpm typecheck`, and `corepack pnpm check`.

`corepack pnpm test` runs the non-database suites. `corepack pnpm test:integration` requires a migrated PostgreSQL database; CI starts PostgreSQL, migrates it, and runs these account-isolation checks. `corepack pnpm build` verifies the production build. The same commands are defined in `package.json` and the CI workflow.

For a coding-agent task pack and focused deterministic graders, see [evals/coding-agent/README.md](evals/coding-agent/README.md). Next.js APIs and conventions are version-specific; follow the generated Next.js instructions above before changing Next.js code.
