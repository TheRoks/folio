# Coding-agent evaluation tasks

This is a small, deterministic task pack for checking coding-agent changes to Folio. It does not invoke an agent or model. Each card is a realistic request with acceptance criteria and focused repository tests; the runner executes the listed tests after an agent has completed the task. The import-boundary task also runs a static architecture grader.

## Starting state

The task cards use clean commit `d2c627dfa4d22bf0a19fadbef8de8cd9d3f254e4` as their reproducible source baseline. The evaluation files live in a later checkout, so use that checkout as the harness and a separate worktree at the baseline for the agent's changes:

```sh
git worktree add /tmp/folio-coding-eval d2c627dfa4d22bf0a19fadbef8de8cd9d3f254e4
cd /tmp/folio-coding-eval
corepack pnpm install --frozen-lockfile
```

Give the agent one task card from `tasks.json`, working only in that worktree. From the checkout containing this evaluation pack, run the task grader against the worktree:

```sh
node scripts/coding-agent-evals.mjs list
node scripts/coding-agent-evals.mjs run today-unread-count --repo /tmp/folio-coding-eval
node scripts/coding-agent-evals.mjs run --all --repo /tmp/folio-coding-eval
```

After the focused grader, run `corepack pnpm check` in the worktree for whole-project formatting, lint, type, and unit checks. Run `corepack pnpm test:integration` only when PostgreSQL is configured and migrated. The CI workflow is the reference for database setup and the production build.

## What the suite measures

The eight tasks cover reader navigation/loading and browser-time-zone behavior, publisher input safety, OPML import, refresh scheduling, article access, and repository architecture. Edge cases include zero unread stories, DST changes and invalid zones, unsafe feed/image URLs, duplicate/nested OPML, account refresh locks, and unauthorized article requests. The architecture task checks that domain/application imports do not cross into Next.js, app UI, infrastructure, or database-driver modules.

There is no AI-powered product behavior in the repository, so this pack contains coding-agent evaluations only. No external model calls, secrets, production data, benchmark framework, or extra dependencies are used.

## Limitations

The runner grades deterministic tests and import boundaries; it does not judge visual quality, whether a task is fully implemented, or the quality of the agent's explanation. Existing tests may not cover every acceptance criterion, so the task instructions require adding focused tests for uncovered behavior. Run one task per clean worktree and record the task ID and resulting commit if comparing agents or revisions.
