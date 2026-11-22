---
name: delete-comment
description: Audit code comments, remove redundant or stale explanations, move decisions into ADRs, track workaround fixes, and enforce a no-new-comments ratchet.
---

# Delete Comment

Use this skill when asked to audit or remove comments from the repository.

## Workflow

1. Read repository `AGENTS.md` files and check `git status`. Treat the requested scope as all tracked, untracked, staged, and unstaged project code unless the user names a narrower section. Preserve unrelated user changes.
2. Inventory comments with language-aware parsing. Include code, stylesheets, SQL migrations, scripts, and configuration. Exclude dependencies, build output, generated files, string contents, URLs, and shebangs. Record generated or compiler-required directives as explicit exceptions.
3. Record each comment's file and original line, then classify it:
   - **Tautology:** restates names, expressions, or behavior visible in the code.
   - **Stale:** refers to behavior, files, tools, or assumptions that no longer apply.
   - **Excuse:** rationalizes a fragile workaround, lint suppression, or other implementation debt.
   - **Decision Record:** captures an important, non-obvious invariant, policy, security boundary, or architectural choice.
4. Apply the matching action:
   - Delete tautologies and stale comments.
   - Delete excuse comments and create an issue describing the underlying implementation debt. Do not disguise an unresolved workaround by moving its explanation into documentation.
   - Move decision records into a concise, numbered ADR under the repository's ADR directory, then remove the inline comment.
   - Preserve only required generated/compiler directives; explain why each one is exempt from the policy.
5. Add a repository lint rule that rejects comments outside an explicit baseline. Seed the baseline from comments intentionally left after this pass, and remove a baseline entry whenever its comment is deleted. This makes the baseline shrink over time and prevents new comments from being added.
6. Write an audit report listing every inventoried comment, its category, action, ADR or issue reference, and any required exception. Estimate comment-only source lines removed from the inventory; distinguish those from documentation lines moved into ADRs.
7. Inspect the final diff, formatting, and lint configuration. Run tests only when the user requests verification.

## Guardrails

- Do not classify a comment from keywords alone. Read the surrounding implementation and existing architecture documentation.
- Do not use raw `rg` matches as the inventory; URLs, template literals, and string fixtures can look like comments.
- Do not edit generated files when their generator would recreate the change. If the generator owns a comment, retain it in the lint baseline or exclude the generated file with a documented reason.
- Do not add comments to explain straightforward code. Prefer clearer names, types, functions, or ADRs where the decision matters.
- Before creating a tracker issue, confirm the relevant tracker and ensure issue creation is authorized. If it is not authorized or unavailable, include a ready-to-file issue draft in the report.
- If work touches Next.js conventions or APIs, read the relevant versioned guide in `node_modules/next/dist/docs/` before editing.
