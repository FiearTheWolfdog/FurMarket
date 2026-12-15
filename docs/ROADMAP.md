# FurMarket — Development Roadmap

**Status:** Plan approved by the owner on 2026-12-15; Phase 1 in progress; **section 9 (age safety, enforcement, and deployment) is proposed and awaiting approval** · **Last updated:** 2026-12-15

Companion documents: [Architecture](./ARCHITECTURE.md) · [Database design](./DATABASE_DESIGN.md) · [Security and moderation](./SECURITY_AND_MODERATION.md) · [Age safety](./AGE_SAFETY.md) · [Deployment](./DEPLOYMENT.md) · [Production checklist](./PRODUCTION_CHECKLIST.md) · [Checklist](./CHECKLIST.md) · [Decisions](./DECISIONS.md)

## 1. Working rules

1. **MVP first.** Nothing from the long-term list (architecture section 16) is built unless the owner approves it.
2. **One phase at a time.** No phase starts before the previous phase has passed its review gate (section 6).
3. **A feature is done only when it is implemented, tested (including negative and authorization cases), documented, and recorded in the [checklist](./CHECKLIST.md).** No feature is claimed to work without that.
4. **No placeholder functionality.** Controls for unbuilt features are absent (section 5).
5. **Spikes before foundations.** The riskiest integrations are proven in a thin end-to-end slice (M1.1) before features are built on them.
6. **Phases are build milestones, not release milestones.** The first external release candidate comes after Phase 6 and the Phase 7 hardening pass.

Sizing is relative (S, M, L, XL), not a time estimate.

## 2. Phase overview

| Phase | Goal | Size | Depends on |
| --- | --- | --- | --- |
| 1 | Project foundation: tooling, database, authentication, layout and design system, user profiles | L | Owner approval |
| 2 | Creator portfolios: creator profiles, media pipeline, galleries, taxonomy, availability | L | 1 |
| 3 | Marketplace: listings, directories, search and filters, saved items | L | 2 |
| 4 | Client request board: requests, proposals, private review, acceptance transaction | XL | 3 |
| 5 | Commission management: records, state machine, timeline, dashboards | L | 4 |
| 6 | Communication and moderation: messaging, notifications, reports, blocking, admin tools | XL | 5 |
| 7 | Testing and deployment preparation: full regression, performance, security, accessibility, runbooks | L | 6 |

**Proposed insertion (section 9):** the age-safety milestones S1 to S3 sit between M1.2 and M1.3, and a deployment track (D0 to D4) runs alongside the phases. Neither starts until the owner approves them (D-34).

## 3. Phase 1 — Project foundation (detailed plan)

### Recommended first implementation milestone: M1.0 and M1.1

M1.0 creates the scaffold and quality gates. M1.1 immediately proves the stack end to end with a **walking skeleton** (register, verify, sign in, authorization test against a real database). Together they remove the biggest technical risks (Next.js 16, Prisma 7 driver adapters, Better Auth, PostgreSQL on Windows without Docker) before any feature work.

| Milestone | Scope | Exit criteria |
| --- | --- | --- |
| **M1.0 Tooling and scaffold** (S) | Next.js 16 + TypeScript `~5.9.3` strict + Tailwind 4; ESLint, Prettier; Vitest and Playwright configured; typed env validation and `.env.example` with a consistency test; `src/proxy.ts` with a per-request CSP nonce; static security headers; liveness endpoint (the readiness endpoint arrives with the database in M1.1); error and not-found pages; honest landing page; CI workflow; `.nvmrc`, `engines`, `.vscode` recommendations; README setup section | `npm run check` (lint, typecheck, tests, build) green; E2E smoke green (page loads, security headers present, liveness endpoint responds); `npm audit` triaged; ESLint 10 plugin peer check resolved (or fallback to 9.39 recorded) |
| **M1.1 Walking skeleton** (M) | Development database per ADR-015; `prisma.config.ts` (migrations URL separate from the pooled runtime URL, ADR-020); Prisma 7 client with `@prisma/adapter-pg` and explicit pool settings; schema files for auth and identity; first migration with raw SQL (roles, grants, CHECKs, `UNLOGGED` rate-limit table, deny-all row-level security and revoked Data API grants); Better Auth wired through an allowlisting route handler; `Actor` and session helper; `defineAction` wrapper v1 with registry; Postgres rate limiter used by auth; file-based dev mailer; sign-up with age-group affirmation (13+, D-03), verify, sign-in, sign-out; readiness endpoint; test-database harness; first authorization tests and the registry coverage test | Integration tests green on real PostgreSQL connected as the app role; every table has RLS enabled and no Data API role holds a grant (tested); E2E register, read email from dev mailbox, verify, sign in, sign out passes; under-13 sign-up refused; unverified sign-in rejected; auth responses uniform for existing and unknown accounts; `/api/auth/admin/*` unreachable; password hashing choice recorded |
| **M1.2 Design system and shell** (M) | Dark-first tokens from VS Code Dark Modern and an opt-in light theme from Light Modern (D-04); theme control (Dark default, Light, System); responsive header, navigation and footer; core components (architecture section 12); loading, empty, error, and confirmation patterns; temporary brand art behind `src/components/brand/`; dev-only component gallery route (excluded from production builds) | Axe-clean shell and gallery in both themes; token contrast test passes; keyboard-only walkthrough passes; verified at phone, tablet, and desktop widths |
| **M1.3 Account lifecycle** (M) | Enforced email verification; forgot and reset password; change password and email (fresh session); session list and revoke; account deletion (fresh session plus emailed confirmation, timing per D-10) with the `eraseUserData` registry and its schema-introspection test; security notification emails; audit events; Better Auth's own logging routed through the redacting logger (R15); breached-password check; production SMTP provider chosen (D-16) | Tests for every flow including token reuse, expiry, enumeration uniformity, and rate limits (forged origin, confirmation-mail flooding, and expiry of unconfirmed accounts are already covered since the M1.1 review); deletion leaves no PII and the coverage test passes |
| **M1.4 Profiles, privacy, roles, authorization foundation** (M) | Profile editing (display name, bio, links, time zone); username rules (D-11); privacy settings that work today (profile visibility, search-engine indexing) with the teen-account defaults (D-26); policy acceptance recording; staff roles with the admin bootstrap script; admin-route guard (no admin pages yet); expanded authorization matrix | Matrix covers profile edit, role mutation (denied), and admin gate; unauthorized profile modification tests pass; teen accounts cannot enable search indexing; no control exists for a setting that does not take effect |
| **M1.5 Phase 1 review gate** (S) | Section 6 gate, including security and accessibility review | All Phase 1 checklist items verified or explicitly deferred with the owner's consent |

**Phase 1 deliberately excludes** avatar and banner upload (needs the Phase 2 media pipeline), notification preferences (nothing to configure until Phase 6), user blocking (Phase 6), and public pages for non-creator members (not in the MVP).

**M1.0 files** (for reference): `package.json`, `.npmrc`, `.nvmrc`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `prettier.config.mjs`, `postcss.config.mjs`, `vitest.config.ts`, `playwright.config.ts`, `.env.example`, `src/config/env.ts`, `src/proxy.ts`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/error.tsx`, `src/app/not-found.tsx`, `src/app/global-error.tsx`, `src/app/api/health/live/route.ts`, `src/styles/globals.css`, `.github/workflows/ci.yml`, `.vscode/extensions.json`.

## 4. Later phases

Detailed implementation plans are written at the start of each phase so they reflect what earlier phases taught us.

### Phase 2 — Creator portfolios

| Milestone | Scope | Exit criteria |
| --- | --- | --- |
| M2.1 Storage and media pipeline (L) | Production storage provider decision (D-14) and dev storage approach; upload intent and finalize; verification and processing; variants; signed URLs; avatar and banner upload; orphan cleanup job | Entire upload fixture suite (security doc section 9) green; private media inaccessible without authorization; EXIF removed |
| M2.2 Creator profile and availability (M) | Enable creator from an existing account with rights affirmation; profile fields; `/creator/[username]`; availability (`OPEN`, `LIMITED`, `CLOSED`, `WAITLIST`) and slots (D-19); terms of service | Authorization tests for profile edits; public page shows no private data; creator capability is derived, not a role |
| M2.3 Portfolio (L) | Items with several images; animated media; collections; tags and categories; cover selection; featured items; reorder; AI disclosure; delete; responsive galleries | Reorder and featured limits tested; AI badge and rights affirmation enforced; accessible gallery; images responsive |
| M2.4 Review gate (S) | Section 6 gate | As above |

### Phase 3 — Marketplace

| Milestone | Scope | Exit criteria |
| --- | --- | --- |
| M3.1 Listings (L) | Taxonomy seed; listing CRUD with packages and images; lifecycle (`DRAFT`, `PUBLISHED`, `PAUSED`, `ARCHIVED`); moderation-state-aware public queries | Illegal lifecycle transitions rejected; only published and visible listings appear publicly |
| M3.2 Search and directories (L) | PostgreSQL search for creators and listings; filters; sorting; keyset pagination; saved listings and saved creators | Query plans reviewed; injection strings tested; filters verified against fixtures |
| M3.3 Review gate (S) | Section 6 gate | As above |

Contact and inquiry buttons stay absent until Phase 4 (section 5).

### Phase 4 — Client request board

| Milestone | Scope | Exit criteria |
| --- | --- | --- |
| M4.1 Requests and board (L) | Request CRUD with attachments; status lifecycle; board browse, search, filters (category, budget, deadline, skills); saved requests | Creators cannot see drafts, cancelled requests, or others' private data |
| M4.2 Proposals (L) | Submit, edit with revision history, withdraw (revision rule per D-06); client review, shortlist, decline; privacy rules | Competing proposals invisible to creators; duplicate-active-proposal rule enforced by the database |
| M4.3 Acceptance and inquiries (L) | Acceptance transaction; `DIRECT` requests from listings (ADR-014, D-05) | Ten-way concurrency test yields exactly one winner; snapshot taken |
| M4.4 Review gate (S) | Section 6 gate | As above |

### Phase 5 — Commission management

| Milestone | Scope | Exit criteria |
| --- | --- | --- |
| M5.1 Commission core (M) | Creation with immutable snapshot; state machine; `commission_events` timeline | Every transition tested, including illegal and stale ones; snapshot unaffected by later edits |
| M5.2 Work tracking (M) | Progress updates; revision rounds; deliverables (images and links, D-08); informational payment status with the standing notice | Payment copy derives from provider capabilities; no claim of held or protected funds |
| M5.3 Dashboards (M) | Client and creator dashboards (active, completed) with a clear timeline | Authorization tests on all dashboard queries |
| M5.4 Review gate (S) | Section 6 gate | As above |

### Phase 6 — Communication and moderation

| Milestone | Scope | Exit criteria |
| --- | --- | --- |
| M6.1 Messaging core (L) | Direct and commission-linked conversations; read state; polling UI; rate limits | Only participants can read; no public API exposure; rate limits tested |
| M6.2 Notifications and preferences (M) | In-app and email notifications; per-category preferences; messaging privacy setting | Preferences change what is sent; emails never contain private content beyond what is intended |
| M6.3 Blocking, reporting, restrictions (L) | Block semantics (D-12); adult-to-teen direct-message rules and elevated report priority for teen accounts (D-26); report intake for users, listings, artwork, requests, messages; evidence snapshots; account restrictions | Block, restriction, and adult-to-teen messaging matrix tests pass |
| M6.4 Admin area and policies (XL) | Staff two-factor gate; queues; content removal; suspension; audit-log viewer; user, listing, and request management; statistics; copyright complaint process (D-17); policy pages (D-18) | Staff-boundary tests; audited access to private content; every staff action has a reason and an audit entry |
| M6.5 Review gate (S) | Section 6 gate | As above |

### Phase 7 — Testing and deployment preparation

| Workstream | Scope | Exit criteria |
| --- | --- | --- |
| Regression | Full automated suite across all phases | Green on a clean database |
| Authorization | Matrix completeness against the operation registry | Registry coverage test green; no unexplained gaps |
| Performance | Query plans for hot paths, N+1 audit, Lighthouse on key pages, load-test baseline | Targets recorded; regressions fixed |
| Security | ASVS Level 2 walk-through, manual penetration checklist, dependency review, secret and backup drills | Findings fixed or accepted by the owner in writing |
| Accessibility | Automated checks plus manual keyboard and screen-reader audit against WCAG 2.2 AA | No known blocking issues |
| Deployment | Vercel and Supabase deployment (D-15, ADR-020) with the owner's follow-up details; registration openness (D-20); runbooks, environment documentation, migration and rollback procedure, backup and restore drill, launch checklist (including removing the `noindex` robots setting and pinning GitHub Actions to commit SHAs) | A person who did not build it can deploy from the docs |

## 5. Capability gating: what stays absent until its backend exists

| UI or feature | Appears in | Why it is absent earlier |
| --- | --- | --- |
| Avatar and banner upload | Phase 2 | Needs the media pipeline |
| "Contact creator" and "Send inquiry" on listings and profiles | Phase 4 (as `DIRECT` requests, ADR-014) | Needs the request and proposal pipeline |
| Answering a creator's proposal questions | Phase 6 (messaging) | Until then, questions are shown to the client read-only |
| Messages, notification bell | Phase 6 | No backend |
| Notification preferences | Phase 6 | Nothing to configure before then |
| Report buttons | Phase 6 | No moderation queue to receive reports |
| `/admin` pages | Phase 6 | The guard exists from M1.4; pages come with the tools |
| Payment status controls | Phase 5, always labeled informational | MVP does not process payments |
| `WAITLIST` queue behavior | Not in the MVP | `WAITLIST` is a display status only |
| "Follow" feed | Not in the MVP | Saved creators are labeled "Save creator" |

If a private beta is wanted before Phase 6, messaging core, report intake, and blocking must be pulled forward together, because messaging without abuse tools is not acceptable.

## 6. Phase review gate

A phase is complete only when all of the following are true and recorded:

- [ ] Every milestone's exit criteria met.
- [ ] Tests pass locally and in CI: unit, integration, authorization matrix, E2E for the phase's journeys.
- [ ] Authorization matrix and registry coverage test updated for every new operation.
- [ ] Security gate (security doc section 12) passed.
- [ ] Accessibility checked (automated plus manual keyboard pass).
- [ ] No placeholder UI. Section 5 re-read against the shipped screens.
- [ ] Documentation and [checklist](./CHECKLIST.md) updated; architecture and database docs corrected where reality diverged.
- [ ] Summary written: what was completed, what was deferred and why, remaining work.
- [ ] Owner has reviewed and approved starting the next phase.

## 7. Spec traceability

| Spec section | Delivered in |
| --- | --- |
| 1 Technology stack | M1.0 and the ADRs |
| 2 User accounts | Phase 1: registration, login, verification, recovery, profile, deletion, roles, working privacy settings. Phase 6: notification preferences, blocking, messaging privacy |
| 3 Creator profiles | Phase 2 |
| 4 Portfolio system | Phase 2 |
| 5 Creator marketplace | Phase 3 (listings, browsing, filters, saving); Phase 4 (inquiries) |
| 6 Client request board | Phase 4 |
| 7 Commission management | Phase 5 |
| 8 Messaging | Phase 6 |
| 9 Search and discovery | Phase 3 (creators, listings); Phase 4 (requests) |
| 10 Dashboards | Client and creator dashboards grow each phase (shell in Phase 1, content Phases 2 to 5); admin in Phase 6 |
| 11 Design requirements | M1.2 and every phase |
| 12 Community safety | Foundations in Phases 1 and 2 (audit log, policy acceptance, rights affirmation, AI disclosure); reports, blocks, moderation, copyright in Phase 6 |
| 13 Security requirements | Every phase; deep review in Phase 7 |
| 14 Database design | [Database design](./DATABASE_DESIGN.md) section 12 |
| 15 Development phases | This roadmap |
| 16 Development workflow | Section 6 review gates |
| 17 Long-term features | Not built; extension points in architecture section 16 |

## 8. Risks

| # | Risk | Mitigation |
| --- | --- | --- |
| R1 | Toolchain churn (Next.js 16, Prisma 7 with an 8.0 RC in flight, TypeScript peer ranges) | Pinned versions; M1.0 and M1.1 spikes; upgrade only at phase boundaries |
| R2 | Better Auth and Prisma 7 integration surprises (id types, generated schema, plugin endpoints) | Resolved in M1.1: `generateId: false` with Prisma-generated UUIDv7, no admin plugin, allowlisted route (ADR-023). Fallbacks were not needed |
| R3 | No local PostgreSQL, Docker, or WSL on the development machine | `embedded-postgres` for local development and tests (D-02 deferred by the owner, default applies); production database is Supabase (D-15) |
| R10 | Vercel and Supabase constraints (pooled connections, serverless time and size limits, no long-running workers, Data API exposure) | ADR-020: pooled runtime URL plus direct migrations URL, deny-all RLS and revoked grants (tested), cron-driven jobs, direct-to-storage uploads; details confirmed in the owner's follow-up prompt |
| R11 | Teens on the platform (13+, D-03) raise child-safety and legal duties | Safeguards in security plan section 10.9; legal review before launch (D-26, D-18) |
| R4 | Nonce-based CSP forces dynamic rendering | Decided in M1.0 (ADR-021): nonces everywhere, all pages dynamic, Cache Components off; revisit SRI in the Phase 7 performance review |
| R5 | Image processing cost on the app server | Limits and quotas; `MediaProcessor` seam; move to the worker when needed |
| R6 | Moderation workload and legal exposure at launch | Policies, staffing, and legal review scheduled before release (D-13, D-17, D-23) |
| R7 | Scope creep | MVP-first rule; long-term list frozen |
| R8 | Cross-phase dependencies (inquiries, questions, messaging) | Section 5 gating; re-sequencing offered if a beta is wanted early |
| R9 | Windows development quirks | Default PowerShell execution policy blocks `npm.ps1` (run `npm.cmd`, or use cmd); native modules need Node-compatible prebuilds; line endings forced to LF by `.gitattributes`; embedded PostgreSQL cannot run from an elevated shell |
| R12 | **Resolved 2026-12-15.** Earlier, TLS to github.com failed from the development machine (an untrusted certificate chain, probably HTTPS inspection by a network proxy or security software). It now works from git, Node, and the browser tools, and the first push succeeded. The VS Code agent shell disables credential prompts (`GIT_TERMINAL_PROMPT=0` and `GCM_INTERACTIVE=Never`), so pushes from it go through VS Code's Git tooling or the owner's own terminal | Keep the rule: never disable certificate verification. CI actions are pinned by major tag, and SHA pinning stays a tracked checklist item |
| R13 | A transitive dependency publishes a security advisory between our checks (it happened in M1.1: `effect`, via `prisma`, GHSA-7589-6fvf-x4pw) | `npm audit` is part of every milestone gate and of CI; use `overrides` for a patched same-major release with a recorded removal condition (ADR-025) |
| R14 | Distributed credential guessing: the per-pair and per-IP sign-in limits do not stop an attacker rotating addresses | Accepted for now (security plan section 6); CAPTCHA or an edge WAF rule in Phase 7 |
| R15 | Better Auth writes its own log lines to the console in a format that bypasses our structured, redacting logger | Route its `logger` option into pino in M1.3, before more auth flows (reset, change email) log through it |
| R16 | **(Proposed track)** Self-reported ages are not verified, so every age protection rests on honesty plus reports and review | Say so everywhere and never use "verified" wording; enforcement and review in S3; revisit verification with counsel ([age safety plan section 13](./AGE_SAFETY.md)) |
| R17 | **(Proposed track)** Showing age labels or minors' profiles helps people who target young users | D-30 (signed-in viewers only, recommended), private and non-indexed defaults, structured first contact, elevated report priority |
| R18 | **(Proposed track)** A forgotten query or action bypasses an age rule | ADR-030: compile-time, registry-time, database-time, and test-time guards; one scenario suite per surface |
| R19 | **(Proposed track)** Moderation capacity and legal exposure: one administrator, appeals, response targets, child-safety reporting procedures | D-32; the S3 scope; written procedures reviewed by counsel; no public launch without staffing and those procedures |
| R20 | **(Proposed track)** Staging touches production data | ADR-034 and D-36: separate projects and secrets, and a startup fingerprint check |
| R21 | **(Proposed track)** Mail that must arrive is lost because `after()` is best-effort | ADR-035: a durable outbox drained by a scheduled job (needs a scheduler faster than once a day) |
| R22 | The repository is public, so plans and the security design are readable by anyone | Secrets verified absent (scan, fresh clone, `.gitignore` tests); D-39 (consider private until launch); turn on GitHub secret scanning and push protection; D-22 (license) |

## 9. Age safety, enforcement, and deployment (proposed, 2026-12-15)

The owner's master requirements update (34 parts) adds an age-safety and enforcement track and a deployment track. **This section is a proposal.** Nothing in it is built, and nothing starts until the owner approves it (D-34 asks about the order). Details: [age safety plan](./AGE_SAFETY.md), [security plan section 13](./SECURITY_AND_MODERATION.md), [database design section 14](./DATABASE_DESIGN.md), [deployment guide](./DEPLOYMENT.md).

### 9.1 Age-safety milestones, between M1.2 and M1.3

The owner's priority order is: age classification and account safety; then adult-only discovery and interaction; then misrepresentation enforcement and moderation; then security and legal readiness; then infrastructure; then deployment documentation.

| Milestone | Scope | Exit criteria |
| --- | --- | --- |
| **S1 Age classification and registration** (M) | `age_profiles`, `age_status_events`, `age_review_requests`; age screen first (birth month and year, D-27); under-13 refusal; acknowledgment checkbox and `AGE_ACCURACY` acceptance; legacy backfill to `UNKNOWN` (D-28); the actor loads the classification (missing means `UNKNOWN`); pure classification and age-up functions plus a daily age-up job; `AgeBadge`; account page; the Terms "Age accuracy" section | Age scenarios 10, 11, 13, 15, 21, and 25 pass at their layers; the migration test passes; a scan finds no "verified" wording for self-reported ages; axe-clean new screens; `npm run check` and `npm run test:e2e` green |
| **S2 Age Preferences and the enforcement framework** (M) | Settings page and four preferences with the database CHECK; `visibleToViewer`, `canView`, `canInteract`, `canTransact`; the `Viewer` convention; the `age` declaration in `defineAction` with its registry test; neutral messages; the scenario-suite harness; the existing-relationship policy written into code comments and tests where it applies | Policy unit tests exhaustive; database-filter tests on seeded rows; age scenarios 1 to 7, 12, 14, and 24 pass at the policy and database level, with surface-level tests listed as pending until each surface exists |
| **S3 Trust and Safety core** (XL) | Reports including the age category, cases, notes, evidence, restrictions and suspension enforced in the action runner, termination records, appeals, blocked identifiers, audit extensions, two-factor for staff, a minimal staff queue and case view; written procedures for legal escalation | Age scenarios 16 to 20, 22, and 23 pass; staff-boundary tests; every moderation action has a reason and an audit entry; the escalation procedures are written (and flagged for counsel) |

After S3 the plan continues with M1.3 (account lifecycle, now honoring legal holds), M1.4 (profiles, with age labels on profile views), and the M1.5 gate, which now includes the age-safety review. Phases 2 to 7 then add the age scenarios that need their surfaces: each phase's exit criteria list the scenarios it completes.

### 9.2 Deployment track (parallel; the owner approves each step)

| Step | Scope | State |
| --- | --- | --- |
| D0 Repository | Code on GitHub with a hardened `.gitignore`, a secret scan, and a README update | **Done 2026-12-15.** Initial commit pushed to `main`; CI passed lint, typecheck, unit tests, build, and the dependency audit on Linux |
| D1 Guides | [Deployment guide](./DEPLOYMENT.md) and [production checklist](./PRODUCTION_CHECKLIST.md) | Written as a proposal (documentation only) |
| D2 Staging | A separate Supabase staging project, Vercel preview wiring, an SMTP sandbox, the bootstrap SQL, and verification of everything marked unverified (pooler behavior with the `pg` driver, `after()`, Argon2 on Vercel, the client IP header, the Data API switched off, the `BYPASSRLS` role) | Needs the owner's accounts and approval. Nothing is purchased without approval |
| D3 Readiness audit | The 20-item audit (Part 24) re-run with results and fixes | After S1 to S3 and M1.3 to M1.5 |
| D4 Launch | Production deployment | Only on the owner's explicit approval, with legal review complete and the [launch checklist](./PRODUCTION_CHECKLIST.md) verified |

### 9.3 Where each part of the owner's requirements is handled

| Parts | Topic | Handled in |
| --- | --- | --- |
| 1, 2, 34 | Process, priorities, plan-first approval | `AGENTS.md`, this section, [decisions D-34](./DECISIONS.md) |
| 3 | Age classification | [Age safety section 3](./AGE_SAFETY.md); S1 |
| 4 | Age-group labels | Age safety section 5; S1 for the component, then each surface |
| 5, 6, 7 | Adult-only discovery, interaction, and commission rules | Age safety sections 6 and 7; S2, then each surface |
| 8 | Protections for minors | Age safety section 9; S1 to S3 and Phases 4 to 6 |
| 9 | Existing conversations, commissions, and age changes | Age safety section 10; written now, enforced with Phases 4 to 6 |
| 10 to 15 | Misrepresentation policy, enforcement, reporting, investigations, verification, legal escalation | [Security plan section 13](./SECURITY_AND_MODERATION.md) and age safety section 13; S3 |
| 16, 17 | Terms wording, registration acknowledgment | Security plan section 13.9; S1 |
| 18 | Age Preferences interface | Age safety section 6; S2 |
| 19 | Database | [Database design section 14](./DATABASE_DESIGN.md); S1 to S3 |
| 20, 21 | Security requirements, tests | Security plan T21 to T29 and section 12; age safety section 14; every milestone |
| 22 | Legal and privacy readiness | Security plan sections 11 and 13.9; before launch |
| 23, 24 | Deployment objective, readiness audit | [Deployment guide](./DEPLOYMENT.md) sections 1, 2, and 11 |
| 25 | GitHub repository | Done (D0): `.gitignore`, README, initial commit |
| 26, 27, 28, 29, 30 | Supabase, Vercel, domain, staging, future deployments | Deployment guide sections 4 to 8 |
| 31 | Launch checklist | [Production checklist](./PRODUCTION_CHECKLIST.md) |
| 32, 33 | Documentation, progress tracking | The README table and the [checklist](./CHECKLIST.md) status vocabulary |
