# FurMarket: working agreements for AI coding agents

Read before changing anything: [architecture](docs/ARCHITECTURE.md), [database design](docs/DATABASE_DESIGN.md), [security and moderation](docs/SECURITY_AND_MODERATION.md), [roadmap](docs/ROADMAP.md), [checklist](docs/CHECKLIST.md), [decisions](docs/DECISIONS.md).

## Process (from the owner's brief)

- Work in phases, one milestone at a time. Do not start the next phase before the current one passes its review gate ([roadmap section 6](docs/ROADMAP.md)).
- Ask the owner when a decision would significantly affect architecture or security. Record decisions in [docs/DECISIONS.md](docs/DECISIONS.md).
- Never claim a feature works unless it is implemented and tested. Update [docs/CHECKLIST.md](docs/CHECKLIST.md) after each milestone.
- No placeholder functionality that appears operational when it is not. Unbuilt features are absent from the UI.
- Keep code modular and maintainable. Comment only complex logic. Keep documentation current.
- The MVP is SFW-only and has no live payments. Never imply that funds are held, protected, or processed by the platform.
- At the end of each phase or milestone, give the owner a summary: features completed, files created, files modified, database changes, security considerations, tests performed, tests passed or failed, known issues, remaining tasks, and recommended next steps. Track features as NOT STARTED, IN PROGRESS, IMPLEMENTED, TESTED, or BLOCKED, and use TESTED only for tests that actually ran.
- Explain technical decisions in plain language. The owner wants to understand how the application works.

## Age safety and release rules (from the owner's master requirements, 2026-12-15)

- **Never describe a self-reported age as "age verified"**, in the interface, docs, or code. The age model, preferences, and enforcement are proposed in [docs/AGE_SAFETY.md](docs/AGE_SAFETY.md) and are not approved. Do not change the schema or add age behavior until the owner approves the plan (D-34).
- Do not present generated legal text, policies, or procedures as legally approved. Flag them for counsel.
- Do not deploy publicly, connect automatic production deployment, change or delete production data, or buy services or domains without the owner's explicit approval.
- Never force-push or rewrite published Git history. Never commit secrets: only `.env.example` is tracked, and it holds placeholders.
- The owner authorized the initial push to <https://github.com/FiearTheWolfdog/FurMarket> on 2026-12-15. Later pushes need the owner's say-so unless they say otherwise. The repository is public.

## Security rules

- Enforce all authorization server-side. Validate every input with Zod. Keep secrets in environment variables only (`.env.example` lists every key); never in code, logs, or client bundles.
- Never disable TLS certificate verification, even if a network blocks a host.

## Toolchain

- Versions are pinned ([ADR-010](docs/DECISIONS.md)): Next.js 16.5.1, TypeScript `~5.9.3`, and Prisma 7.x (install `prisma@7` and `@prisma/client@7`, never a bare `npm install prisma`, whose `latest` tag is a release candidate). Upgrade only for security fixes or at a phase boundary, with the owner's approval.
- Windows PowerShell blocks `npm.ps1`. Run `npm.cmd` and `npx.cmd`, or use cmd.
- `npm run check` runs lint, typecheck, unit tests, and build. `npm run test:e2e` builds for production and runs Playwright.
- For Next.js APIs, prefer the version-matched docs in `node_modules/next/dist/docs/` over memory.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
