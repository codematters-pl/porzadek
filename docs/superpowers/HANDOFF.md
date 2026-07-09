# Porządek — session handoff / resume guide

> Written 2026-07-09 when switching to a new laptop. This file lets a fresh Claude Code
> session (on any machine) pick up where we left off. The live chat session and the local
> `~/.claude` memory do NOT transfer across machines — git does. Everything you need is here
> or in git history.

## How to resume on the new laptop

1. `git clone https://github.com/codematters-pl/porzadek.git && cd porzadek`
2. `git checkout locations-items-search` (the in-progress branch; `main` has the finished work).
3. `pnpm install`. Node >=24, pnpm 9. Docker required for tests (Testcontainers spins ephemeral Postgres).
4. Open Claude Code in the repo and say: *"Resume Porządek from docs/superpowers/HANDOFF.md — continue the Locations+Items+Search plan with subagent-driven-development, starting at Task 2."*
5. Re-add the reference repo if needed: bezpieczneosiedle (the pattern source) is a separate repo — `/add-dir` its path if available. Not required to continue; patterns are already captured in `docs/superpowers/reference/`.

## Where things stand

**Done & merged to `main`:**
- **Design spec** — `docs/superpowers/specs/2026-06-30-porzadek-design.md`
- **Plan 1 — Foundation** — monorepo (pnpm+turbo), `@porzadek/database` (full Prisma model, 12 entities, migration `0001_init`), `@porzadek/types`, shared eslint/tsconfig. Merged.
- **Plan 2 — API core** — NestJS `apps/api`: Supabase-JWT auth (global AuthGuard + non-prod `X-Dev-User-Email` bypass), Spaces + Members RBAC (`SpaceGuard`, `@SpaceRoles`, roles owner|editor|viewer), hashed-token invites, health. 25 tests incl. Testcontainers e2e. Merged.

**In progress — Plan 3 (Locations + Items + Search)** on branch `locations-items-search`:
- Plan: `docs/superpowers/plans/2026-07-05-locations-items-search.md` (5 tasks, full code).
- **Task 1 DONE** (commit `9851943`): qr-slug helper + LocationTypes module; also exported `SpaceGuard` from `SpacesModule` (needed by all feature modules).
- **Task 2 NEXT**: Locations module (tree CRUD, auto QR slug, path/subtree helpers, `GET /locations/by-qr/:qrCode`). Two prior attempts died on transient **"API Error: Overloaded"** (server overload, not a task problem) after partial work — the partial files were discarded, working tree is clean at `9851943`. Just re-run Task 2 fresh.
- Tasks 3-5 pending: Taxonomy (tags/categories), Items, Search (tsvector migration `0002` + e2e).

**Not started:** Plan 4 (photo pipeline), Plan 5 (mobile — design already captured, see below), Plan 6 (QR "move here" / quick-locate / favorites / activity-log).

## Process to continue (subagent-driven-development)

We execute each plan with the `superpowers:subagent-driven-development` skill:
- One implementer subagent per task (fresh context; hand it only its task brief), then a task reviewer (spec + quality), fix loop, and a final whole-branch review (opus) before merge.
- Task briefs: `<skill>/scripts/task-brief <plan-file> <N>` → writes `.superpowers/sdd/task-N-brief.md`.
- Review packages: `<skill>/scripts/review-package <base> <head>`.
- Progress ledger lives at `.superpowers/sdd/progress.md` — **gitignored, so it did NOT transfer.** Rebuild it from `git log` (each completed task is a commit/feat) + this file. Current branch's ledger said: Task 1 complete; Task 2 next.
- Model use: implementers/reviewers on `sonnet`; final whole-branch review on `opus`; trivial mechanical steps on `haiku`.

## User preferences (these lived in `~/.claude` memory — preserved here so they survive the machine switch)

- **All docs, code, identifiers, ENV names in English** — even though we chat in Polish.
- **Dev workflow:** develop by deploying to the **dev** environment and running there; **locally run only tests** (no always-on services — don't overload the machine). Dev DB is **Supabase managed Postgres**; DB-dependent tests use **ephemeral Testcontainers Postgres** (Docker only during test runs).
- **Solo developer:** finish branches by **merging locally to `main`** — **no pull requests**.
- Stack decisions: pluggable photo storage (Supabase Storage OR DigitalOcean Spaces via a `StorageProvider` port) — for Plan 4. Auth = Supabase (email/pass + Google + Apple). Deployment reuses bezpieczneosiedle's SOPS+age secrets + shared Docker host (for a later deployment plan).

## Mobile design (for Plan 5)

- A Figma Make prototype exists at `../PorzadekMobileAppPrototype` (separate repo, web app mimicking mobile).
- Its design is captured in `docs/design/mobile-design-from-prototype.md` (palette teal `#0F9D8C` + amber accents + stone neutrals, 9 screens, web→React-Native/NativeWind component mapping). Plan 5 rebuilds it in Expo + NativeWind.
- The Figma Make prompt used is in `docs/figma-make-prompt.md`.

## Key references

- API conventions copied from bezpieczneosiedle: `docs/superpowers/reference/bezpieczneosiedle-api-patterns.md`
- All plans: `docs/superpowers/plans/`
- Design spec: `docs/superpowers/specs/`
