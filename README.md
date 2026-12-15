# FurMarket (working title)

A portfolio platform, creator marketplace, and commission request system for the furry community: artists, fursuit makers, 3D, VRChat and VTuber creators, animators, writers, graphic designers, programmers, merchandise creators, and the clients who commission them.

> **Status: Phase 1 in progress. M1.0 (tooling), M1.1 (walking skeleton), and M1.2 (design system and shell) are done and verified.**
> You can create an account, confirm your email, sign in, and sign out, against a real PostgreSQL database, in a dark-first interface with an optional light theme, a shared component set, strict security headers, rate limits, and tests at every layer. There is no password reset, profile editing, or marketplace feature yet. The [checklist](docs/CHECKLIST.md) lists exactly what exists and what does not.
>
> **Proposed, not built:** an age-safety and enforcement track and a deployment track, waiting for the owner's approval. See the [age safety plan](docs/AGE_SAFETY.md) and the [deployment guide](docs/DEPLOYMENT.md).

## MVP boundaries

- **SFW-only.** No adult-content hosting.
- **No live payments.** Payment status is informational. The platform does not process, hold, or protect funds, and the interface must never imply that it does.
- **Honest UI.** Nothing is shown that does not work. Features whose backend does not exist yet are absent.
- Long-term features (payments, reviews, subscriptions, video, multi-language, and so on) are designed for but not built. See [architecture section 16](docs/ARCHITECTURE.md).

## Documentation

| Document | What it covers |
| --- | --- |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Platform understanding, technology decisions with verified versions, system design, modules, directory structure, cross-cutting design, media pipeline, design system, testing, deployment |
| [docs/DATABASE_DESIGN.md](docs/DATABASE_DESIGN.md) | Entity review, ER diagrams, enumerations, constraints and indexes, concurrency, snapshots, search, retention, migration plan by phase |
| [docs/SECURITY_AND_MODERATION.md](docs/SECURITY_AND_MODERATION.md) | Threat model, authorization test matrix, hardening, upload security, rate limits, community safety, legal flags |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Phases and milestones with exit criteria, spec traceability, capability gating, risks, review gates |
| [docs/CHECKLIST.md](docs/CHECKLIST.md) | Running feature checklist; an item is checked only when implemented, tested, and documented |
| [docs/DECISIONS.md](docs/DECISIONS.md) | Architecture decision records and every open product decision with a recommended default |
| [docs/AGE_SAFETY.md](docs/AGE_SAFETY.md) | **Proposed.** Age classification, labels, Age Preferences, the one age policy, protections for minors, and the test plan for the 25 age scenarios |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | **Proposed.** Vercel and Supabase compatibility review, step-by-step guides, staging, domain, future deployments, and the readiness audit |
| [docs/PRODUCTION_CHECKLIST.md](docs/PRODUCTION_CHECKLIST.md) | Launch checklist. An item is checked only when verified |

The age-safety documents were proposed on 2026-12-15 and are not approved or built. Document names in the owner's requirements map onto these: moderation and security are both in `SECURITY_AND_MODERATION.md`, the database document is `DATABASE_DESIGN.md`, and development progress is the checklist plus the roadmap.

## Stack

Next.js 16 (App Router), React 19, TypeScript 5.9, Tailwind CSS 4, PostgreSQL 18, Prisma 7, Better Auth, Zod 4, Vitest, Playwright; S3-compatible object storage arrives with Phase 2. Versions were verified on 2026-12-15; the reasoning, including why Better Auth rather than Auth.js and why TypeScript is pinned below 7, is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Hosting direction is Vercel and Supabase (details pending).

## Working agreements

- **Secrets live in environment variables only.** `.env*` files are git-ignored except `.env.example`, which holds placeholders.
- **Definition of done:** implemented, authorized server-side, validated, tested (including negative and authorization cases), documented, recorded in the checklist.
- **Phases are gated.** No phase starts before the previous one passes its review ([roadmap](docs/ROADMAP.md)).
- **Line endings are LF** (enforced by `.gitattributes`).
- **Published history is never rewritten** (no force-push to `main`), and hosting or automatic production deployment is never connected without the owner's explicit approval.

## Getting started

Requirements: Node.js 22.12 or newer (24 LTS recommended, see `.nvmrc`) and npm. No Docker or system PostgreSQL is needed: development and tests use a PostgreSQL 18 that runs in user space (`embedded-postgres`).

```bash
npm install
npm run db:start   # once per session; keep it running. First run creates the database, roles, and .env.local
npm run dev        # http://localhost:3000  (in a second terminal)
```

`npm run db:start` generates random passwords and an auth secret into `.env.local` (git-ignored), applies the migrations, and keeps the database running until you stop it. It cannot run from an elevated (administrator) shell. Emails the app "sends" in development are written as JSON files to `.data/mailbox/`; open the newest one to find the confirmation link.

| Command | What it does |
| --- | --- |
| `npm run check` | Lint, typecheck, unit tests, integration tests, production build, and a check that the build contains no development-only routes |
| `npm test` | Unit tests (Vitest) |
| `npm run test:integration` | Integration tests against a throw-away PostgreSQL with the real roles and migrations |
| `npm run test:e2e` | Builds with the component gallery, then runs the Playwright end-to-end tests with their own throw-away database. First run: `npx playwright install chromium`. Run `npm run build` afterwards before deploying, because the end-to-end build includes the dev-only gallery |
| `npm run db:start` | Start the local development database (see above) |
| `npm run db:migrate` | Apply pending migrations to the database named by `MIGRATION_DATABASE_URL` |
| `npm run lint` and `npm run format` | ESLint and Prettier |

Notes:

- While developing, `/dev/components` shows every shared component in every state; switch the theme in the footer to check both palettes. The route exists only in `next dev` and in the end-to-end build, never in `npm run build`.
- Configuration comes from environment variables, validated at startup (`src/config/env.ts`). `.env.example` documents every variable. Production requires https, a trusted proxy header, and a real mail transport (not built yet, so a public deployment is not possible yet).
- On Windows, PowerShell may block `npm.ps1` (execution policy). Run `npm.cmd`, use cmd, or allow local scripts with `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.
- Next.js collects anonymous usage telemetry. Opt out with `npx next telemetry disable`.
- `next dev` maintains the managed Next.js blocks in `AGENTS.md`. Commit the file with your work; project rules for AI coding agents live above those blocks.
- Never disable TLS certificate verification to work around a network problem ([roadmap R12](docs/ROADMAP.md)).

## Environment variables

For local work you set nothing by hand: `npm run db:start` writes `.env.local`. For any other environment, set these in the platform's secret store, never in a committed file. `.env.example` lists every key with placeholders.

| Variable | Needed | Purpose |
| --- | --- | --- |
| `APP_URL` | Production | Public base URL without a trailing slash. Must be https on any public host. Defaults to `http://localhost:3000` in development |
| `DATABASE_URL` | Always | Runtime PostgreSQL connection as the least-privilege application role. In production use the pooled connection string |
| `DATABASE_POOL_MAX` | No (5) | Maximum connections per server instance, 1 to 50 |
| `MIGRATION_DATABASE_URL` | When migrating | Prisma CLI connection as the migrator role (a direct or session-pooler URL). The running app never reads it |
| `AUTH_SECRET` | Always | Signs auth tokens: 32 or more random characters, for example `openssl rand -base64 32` |
| `MAIL_TRANSPORT` | No (`file`) | Only `file` exists. It writes messages to `MAILBOX_DIR` and is refused on a public production host |
| `MAIL_FROM` | Production | Sender shown on outgoing mail |
| `MAILBOX_DIR` | No | Where the `file` transport writes (default `.data/mailbox`) |
| `TRUSTED_PROXY_HEADER` | Public production | Lower-case name of the header your platform sets to the real client IP. Without it every visitor shares one rate-limit bucket |
| `LOG_LEVEL` | No (`info`) | `fatal`, `error`, `warn`, `info`, `debug`, `trace`, or `silent` |

## Known issues and limitations

- **Not deployable to the public yet.** Production refuses to start on a public host without a real mail transport, and only the local `file` transport exists.
- **The account lifecycle is incomplete.** There is no password reset, change of email or password, session list, or account deletion yet (milestone M1.3).
- **Age is self-reported and unverified.** Registration asks people to choose "18 or older" or "13 to 17, and a parent or guardian has agreed to the Terms and Privacy Policy for me". Nothing checks either answer, so the product must never describe an account as "age verified". No feature depends on age yet because no social or marketplace feature exists yet.
- **Age safety, moderation, and enforcement are proposed, not built.** Adult-only browsing and contact settings, age-group labels, reporting, investigations, suspension, termination, and appeals do not exist. The design is in the [age safety plan](docs/AGE_SAFETY.md), and the app must not be opened to the public before it, and the legal review it depends on, are done.
- **The legal pages are drafts.** Terms, Privacy Notice, and Community Guidelines need review by a qualified lawyer before launch, especially the 13+ policy and the parental-consent wording.
- **Accessibility has automated coverage only.** The axe checks pass in all three themes, but a manual screen-reader pass is still owed. The Tooltip and Breadcrumbs components are not built.
- **Hosting is unverified.** Vercel and Supabase behavior (connection pooling, sending mail after the response with Next.js `after()`, object storage) has not been exercised on real infrastructure.
- **The end-to-end build is not a deployable build.** It includes the dev-only component gallery. Run `npm run build` (then `npm run check:build-routes`) before deploying.

## Deployment status

Nothing is deployed. The repository is not connected to Vercel, Supabase, or any other host, and no automatic deployment is configured. The workflow in `.github/workflows/ci.yml` only checks the code (lint, typecheck, unit tests, build, end-to-end tests, and a dependency audit); it never deploys. The hosting direction is Vercel for the app and Supabase for PostgreSQL and object storage, and the step-by-step guide will be written with the deployment phase.

## Repository

Source: <https://github.com/FiearTheWolfdog/FurMarket> (public; default branch `main`). Because the repository is public, never commit secrets, real user data, or private moderation material. No license has been chosen yet.
