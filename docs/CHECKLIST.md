# FurMarket — Development Checklist

**Last updated:** 2026-12-15 · Maintained after every milestone. See the [roadmap](./ROADMAP.md) for scope and exit criteria.

**Legend:** `[x]` done and verified (with evidence in the note) · `[ ]` not done. Partial work is not checked. An item is checked only when it is implemented, tested including negative and authorization cases, and documented.

**Status words for the proposed age-safety and deployment tracks** (tables below): `NOT STARTED` · `IN PROGRESS` · `IMPLEMENTED` (built, not yet tested) · `TESTED` (tests ran and passed; the evidence is in the note) · `BLOCKED` (waiting on a decision or a person; the note says which). "Policy tested, surface pending" means a rule is tested but the feature it protects does not exist yet. Nothing is marked `TESTED` unless the tests were actually run.

Companion documents: [Architecture](./ARCHITECTURE.md) · [Database design](./DATABASE_DESIGN.md) · [Security and moderation](./SECURITY_AND_MODERATION.md) · [Age safety](./AGE_SAFETY.md) · [Roadmap](./ROADMAP.md)

## Milestone 0 — Planning and repository preparation

- [x] Inspect the existing repository: empty folder, greenfield, nothing to preserve
- [x] Verify local tools: Node 26.14.0 LTS, npm 11.21.3, git 2.51.2; **no** Docker, `psql`, WSL, or pnpm
- [x] Verify stack versions and compatibility against the npm registry and official docs ([architecture 18](./ARCHITECTURE.md))
- [x] Architecture document ([ARCHITECTURE.md](./ARCHITECTURE.md))
- [x] Database design proposal with relationship review ([DATABASE_DESIGN.md](./DATABASE_DESIGN.md))
- [x] Security and moderation plan ([SECURITY_AND_MODERATION.md](./SECURITY_AND_MODERATION.md))
- [x] Roadmap with exit criteria and spec traceability ([ROADMAP.md](./ROADMAP.md))
- [x] Decision log and unresolved product decisions ([DECISIONS.md](./DECISIONS.md))
- [x] Repository hygiene: `git init` on `main`, `.gitignore` (blocks `.env*` and local data), `.gitattributes` (LF), `.editorconfig`, `README.md`
- [x] Code pushed to GitHub (2026-12-15): <https://github.com/FiearTheWolfdog/FurMarket>, branch `main`, commit `545ffc8` "Initial FurMarket project setup" (174 files). Evidence: `git ls-remote` and the GitHub API show the same commit; a fresh bare clone of the public repository has 174 files, one commit, and only `.env.example` among environment files. The repository is public (D-39) and has no license (D-22)
- [x] `.gitignore` hardened (keys, certificates, hosting CLI state, database files, logs): 52 paths that must be ignored are ignored and 18 that must stay tracked are tracked
- [x] Secret scan before the first commit: 174 text files checked for private keys, GitHub, AWS, Slack, Stripe, Google, and Supabase keys, JWTs, connection strings with credentials, secret-looking assignments, the values in `.env.local`, and the developer's local identity. No findings; 9 pattern matches reviewed and all are test fixtures or field ids
- [x] Fresh-clone verification of the committed tree (Windows): `npm ci`, lint, typecheck, 301 unit tests (22 files), 55 integration tests (6 files), production build, no dev-only routes in the build. CI on GitHub's Linux runners (run 1): lint, typecheck, unit tests, build, the Playwright end-to-end job, and the dependency audit all passed
- [x] Owner approval of the plan and the blocking decisions (2026-12-15): D-01 Better Auth; D-03 13+; D-04 dark-first VS Code palette with opt-in light; D-02 deferred (default applies); D-15 direction Vercel and Supabase
- [ ] Remaining open decisions answered as they fall due ([DECISIONS.md](./DECISIONS.md))

## Phase 1 — Project foundation

### M1.0 Tooling and scaffold
- [x] Next.js 16.5.1, React 19.3.1, TypeScript 5.9.3 (strict), Tailwind 4.3.5 scaffold with exact pinned versions; `package-lock.json` generated
- [ ] First git commit (needs a git identity, which is not configured; the owner decides)
- [x] ESLint 10.17 (the Next.js 16.5.1 template default; the 9.39 fallback was not needed), Prettier 3.10, `.editorconfig`
- [x] Import-boundary lint rules, and `$queryRawUnsafe` and `dangerouslySetInnerHTML` bans: verified with a deliberately violating file (3 errors with the intended messages)
- [x] Vitest 5.1 and Playwright 1.66 configured
- [x] Typed env validation (`src/config/env.ts`); 9 tests cover defaults, fail-closed production, the https rule, `.env.example` consistency, and no secret in `NEXT_PUBLIC_*`
- [x] `src/proxy.ts` (per-request CSP nonce) and static security headers in `next.config.ts`; E2E asserts headers, zero CSP violations, nonce uniqueness, and a canary that an inline handler without a nonce is blocked
- [x] Liveness endpoint (E2E: 200, `{"status":"ok"}`, `no-store`)
- [x] Not-found page (E2E)
- [ ] Error and global-error boundaries: built but not yet exercised by a test (component tests arrive with M1.2)
- [x] Honest landing page (E2E asserts no buttons and no sign-up or sign-in links; `noindex` until launch; axe finds no violations)
- [x] Production build verified: every route is dynamic (`ƒ`) as required by ADR-021; `next dev` verified with no CSP violations or console errors
- [ ] CI workflow: written and YAML-validated, but not yet run (needs a GitHub remote, D-21)
- [ ] Pin GitHub Actions to commit SHAs (currently major tags; github.com's TLS chain is not trusted from this machine, [roadmap R12](./ROADMAP.md))
- [x] `npm run check` green (lint, typecheck, 17 unit tests, build); `npm run test:e2e` green (9 tests); `npm audit`: 0 vulnerabilities

### M1.1 Walking skeleton
- [x] Development database working per ADR-015: `npm run db:start` starts PostgreSQL 18 in user space, creates the two roles, writes `.env.local`, and applies migrations (verified on this machine; cannot run from an elevated shell)
- [x] Prisma 7 configured (`prisma.config.ts`, `prisma-client` generator, `@prisma/adapter-pg`, explicit pool and connection-timeout settings); CLI pinned to 7.x (`prisma@7.10.1`); `prisma validate` and `migrate deploy` run in every integration run
- [x] Auth and identity schema; two migrations (init, security) with roles, grants, CHECKs, `UNLOGGED` rate-limit table (integration: constraint tests)
- [x] Deny-all row-level security and revoked Data API grants on every table; tests assert both, including a probe table, a leaked-view probe, and that no view, sequence, or function is exposed (ADR-017, ADR-020)
- [x] Runtime and migrations connections are separate and use different roles (`DATABASE_URL` as the DML-only role, `MIGRATION_DATABASE_URL` as the owner). Behaviour through a real pooler (PgBouncer or Supavisor) is **not** verified yet; it waits for the Supabase details
- [x] Better Auth integrated; the route forwards only `GET /api/auth/verify-email`; `/api/auth/admin/*` and every other path answer 404 (integration and E2E); a confirmation link cannot redirect off-site (E2E, production build)
- [x] Password hashing decided and recorded (Argon2id, ADR-022); a test asserts stored hashes are `$argon2id$`
- [x] `Actor` and session helper; `defineAction` wrapper with an operation registry and exhaustive access checking (unit: 16 runner tests)
- [x] Postgres rate limiter, used by auth: atomic under 30 concurrent requests, fresh window after expiry, one row per key, expired rows pruned (integration)
- [x] File-based dev mailer (unit and integration); refused on a public production host
- [x] Sign up with 13+ age-group affirmation (under-13 impossible: only two options exist and the server rejects anything else), verify email, sign in, sign out (integration and E2E, in a real browser)
- [x] Readiness endpoint checks the database (unit, integration against the real database, E2E)
- [x] Unverified sign-in rejected; sign-up for an existing email answers exactly like a new one and warns the owner; sign-in failure does not reveal which part was wrong (integration and E2E)
- [x] Test-database harness: throw-away PostgreSQL with the real roles and migrations, connecting as the app role (integration), and a separate one behind the production build (E2E)
- [x] First authorization tests: registry coverage test (`tests/authz/`) fails if an operation has no matrix entry or the wrong access level
- [x] Cross-site form posts are rejected: a replayed Server Action with a forged or `null` Origin is refused while the same request from this site is processed (E2E, production build)
- [x] Confirmation emails: capped at 5 per address per hour however they are requested; never repeat anything the registrant typed (integration)
- [x] Accounts never confirmed within 7 days are removed, freeing their username and address; staff and audited accounts exempt; confirmation racing the clean-up never half-deletes (integration, 40 rounds)
- [x] Registration takes at least 250 ms whatever the outcome, which removed a measured ~5 ms signal between a new and an existing address (integration). To re-measure on production hardware in Phase 7
- [x] Mail is scheduled through a tested `after()` helper; whether it survives past the response on Vercel is **unverified** until a deployment exists (the `after()` call itself cannot be exercised without Vercel)
- [x] `npm run check` green (lint, typecheck, 301 unit tests, 55 integration tests, production build, no development-only routes in it); `npm run test:e2e` green (70 tests); `npm audit`: 0 vulnerabilities (one `effect` override, ADR-025)

### M1.2 Design system and shell
- [x] Dark-first tokens from VS Code Dark Modern; opt-in light theme from Light Modern; theme control (Dark default, Light, System). The server renders the choice from a cookie into `<html data-theme>`, so there is no flash and no inline script (ADR-026; E2E asserts the server HTML, the default, tampered cookies, live switching, reload persistence, keyboard operation, and System following the browser)
- [x] Token contrast test: 168 checks over every text and UI pair in the dark, light, and system blocks of the real stylesheet (WCAG 2.2 AA: 4.5:1 text, 3:1 UI)
- [x] Temporary brand art behind `src/components/brand/` and `src/components/ui/icon.tsx`, swappable for final artwork. The favicon `src/app/icon.svg` is separate temporary art
- [x] Responsive header and footer; skip link, landmarks, and a single `<main>` in the root layout (E2E). There is no primary navigation yet because there is nothing to navigate to; it arrives with Phase 2
- [x] Core components built and exercised in the gallery: Button, ButtonLink, IconButton, Field with text, textarea, and select fields, CheckboxField, RadioGroupField, SwitchField, FormErrorSummary, Dialog, ConfirmDialog, Toast, Tabs, DropdownMenu, Alert, Badge and StatusBadge, Card, Avatar, Skeleton, Spinner, EmptyState, ErrorState, Pagination, ThemeToggle
- [ ] Tooltip and Breadcrumbs are **not built**: no screen needs them yet, so they are added with the first feature that does
- [x] Dev-only component gallery at `/dev/components`: present in `next dev` and in the end-to-end build only. The guard `npm run check:build-routes` fails if a normal production build contains it (verified to fail with the gallery and pass without it)
- [x] Axe finds no violations: the gallery in all three themes, every interactive state (form errors, open menu, toasts, another tab, dialog, destructive confirm) in both themes, the account pages in light, the 404 page in both
- [x] Keyboard behaviour of every custom widget is tested in a real browser: dialog (focus, Escape, outside click, focus return, confirm focuses the safe choice, no dismissal while working), menu (arrow keys, Home and End, type-ahead, skips disabled items, Escape, Tab), tabs, toasts (urgency, dismiss, limit, hover pause), error summary (focus and field links), switch, reduced motion
- [ ] A human keyboard-only and screen-reader pass (NVDA or VoiceOver) has **not** been done. Automated checks cannot confirm announcements; this needs a person before launch
- [x] Verified at 320, 375, 768, and 1280 px in both themes: no sideways scrolling on any page (E2E, a layout bug that this found and that was fixed: the header overflowed at phone width); every control in the gallery is at least 44 px tall (E2E); phone and desktop screenshots reviewed in both themes
- [x] Dark and light themes both verified (D-04). The owner should still look at both and say whether the look is right, because colour and tone are a taste call

### Age-safety track (proposed 2026-12-15; awaiting the owner's approval and decisions D-27 to D-34)

Nothing below is built. The plan is in the [age safety plan](./AGE_SAFETY.md), [security plan section 13](./SECURITY_AND_MODERATION.md), and [database design section 14](./DATABASE_DESIGN.md).

| Item | Status | Note |
| --- | --- | --- |
| **S1** Age classification and registration | BLOCKED | Waiting on D-27 to D-29 and the order (D-34) |
| S1 `age_profiles`, `age_status_events`, `age_review_requests`, and their constraints | NOT STARTED | |
| S1 age screen first (birth month and year); under-13 refusal | NOT STARTED | Counsel to review the flow |
| S1 acknowledgment checkbox; `AGE_ACCURACY` acceptance recorded with its version | NOT STARTED | |
| S1 legacy backfill to `UNKNOWN`, with a migration test | NOT STARTED | Only development and test accounts exist |
| S1 automatic age-up (daily job and a check at sign-in) | NOT STARTED | |
| S1 `AgeBadge` and labels | NOT STARTED | Who sees them: D-30 |
| S1 Terms "Age accuracy" section | NOT STARTED | Wording needs legal review |
| **S2** Age Preferences page and the four preferences | NOT STARTED | |
| S2 policy module: `visibleToViewer`, `canView`, `canInteract`, `canTransact` | NOT STARTED | |
| S2 `Viewer` convention, the `age` declaration in `defineAction`, and its registry test | NOT STARTED | |
| S2 scenario-suite harness | NOT STARTED | |
| **S3** Reports (including the age categories), cases, notes, evidence | BLOCKED | Waiting on D-32 |
| S3 restrictions, suspension, and termination enforced in the action runner | NOT STARTED | |
| S3 appeals, blocked identifiers, audit extensions | NOT STARTED | D-33 |
| S3 staff two-factor and a minimal staff queue | NOT STARTED | |
| S3 written legal-escalation procedures | NOT STARTED | Needs counsel |
| The 25 required age scenarios ([age safety plan section 14](./AGE_SAFETY.md)) | 0 of 25 TESTED | Scenarios that need listings, requests, messages, or commissions stay "policy tested, surface pending" until those features exist |

### M1.3 Account lifecycle
- [x] Email verification enforced (done in M1.1; sign-in refused until confirmed)
- [ ] Forgot and reset password (single-use, expiring tokens; other sessions revoked)
- [ ] Change password and email (fresh session)
- [ ] Session list and revoke
- [ ] Account deletion: fresh session plus emailed confirmation; `eraseUserData` registry; schema-introspection coverage test
- [ ] Security notification emails
- [ ] Audit events for security-relevant actions
- [ ] Route Better Auth's own log lines through the redacting logger ([roadmap R15](./ROADMAP.md))
- [ ] Breached-password check; real mail transport (D-16)
- [ ] Tests: token reuse and expiry, enumeration uniformity, rate limits (forged origin is already covered)

### M1.4 Profiles, privacy, roles, authorization foundation
- [ ] Profile editing (display name, bio, links, time zone)
- [ ] Username rules, reserved names, change policy (D-11)
- [ ] Privacy settings that take effect today (profile visibility, search-engine indexing)
- [ ] Policy acceptance recorded with version
- [ ] Teen-account defaults: not search-indexed and cannot enable indexing; profile visibility defaults to signed-in only (D-26)
- [ ] Staff roles; admin bootstrap script; admin-route guard
- [ ] Authorization matrix: profile edit, role mutation denied, admin gate
- [ ] Unauthorized profile modification tests

### M1.5 Phase 1 review gate
- [ ] [Roadmap section 6](./ROADMAP.md) gate passed and recorded
- [ ] Owner approval to start Phase 2

## Phase 2 — Creator portfolios

- [ ] Storage provider decision (D-14) and dev storage approach recorded
- [ ] Upload intent and finalize; real-type detection; size, pixel, and frame limits
- [ ] Re-encode with metadata stripped; responsive variants
- [ ] Private storage with signed URLs; public derivatives on a separate media origin
- [ ] Full upload fixture suite passing
- [ ] Orphaned-upload cleanup job
- [ ] Avatar and banner upload
- [ ] Enable creator profile from an existing account, with rights affirmation
- [ ] Creator profile fields: display name, username, picture, banner, bio, social links, website, specialties, commission availability, starting price, average turnaround, terms of service
- [ ] Availability (`OPEN`, `LIMITED`, `CLOSED`, `WAITLIST`) and slots
- [ ] Public page at `/creator/[username]` with no private data
- [ ] Portfolio: upload images and supported animated media, descriptions, collections, tags, cover image, reorder, featured, delete
- [ ] AI-usage disclosure and per-item rights affirmation
- [ ] Responsive, accessible galleries
- [ ] Categories and tags seeded and manageable
- [ ] Authorization and negative tests for every operation
- [ ] Phase review gate passed

## Phase 3 — Marketplace

- [ ] Listing fields: title, description, category, tags, example images, starting price, packages, delivery time, revision policy, commercial-use terms, requirements, availability, creator terms
- [ ] Listing lifecycle (`DRAFT`, `PUBLISHED`, `PAUSED`, `ARCHIVED`): edit, pause, publish, archive
- [ ] Moderation-state-aware public queries
- [ ] Creator directory and listing directory
- [ ] PostgreSQL search with filters (category, keywords, tags, price range, availability, specialties, delivery time) and sorting (newest, recently updated, price, relevance)
- [ ] Keyset pagination; query and page-size caps
- [ ] Save listings and save creators
- [ ] Authorization, injection, and filter-correctness tests
- [ ] Phase review gate passed

## Phase 4 — Client request board

- [ ] Request fields and lifecycle (`DRAFT`, `OPEN`, `REVIEWING`, `ASSIGNED`, `CLOSED`, `CANCELLED`); create, edit, publish, close
- [ ] Attachments on private storage
- [ ] Board: browse, search by category, filter by budget, deadline, required skills; save requests
- [ ] Proposals: price, delivery time, introduction, portfolio links, revision details, additional questions; submit, edit with history, withdraw
- [ ] Client review: shortlist, accept, decline
- [ ] Proposals private: competing proposals and confidential client information invisible to creators (tested)
- [ ] Duplicate active proposals blocked by a database constraint
- [ ] Acceptance in one transaction; ten-way concurrency test yields exactly one winner
- [ ] `DIRECT` requests from listings (ADR-014), if approved
- [ ] Phase review gate passed

## Phase 5 — Commission management

- [ ] Commission created on acceptance with an immutable agreement snapshot
- [ ] State machine (`PENDING` through `COMPLETED`, `CANCELLED`, `DISPUTED`); every transition tested, including illegal and stale
- [ ] Activity timeline (`commission_events`)
- [ ] Progress updates, revision rounds, deliverables (D-08)
- [ ] Informational payment status with the standing notice; no claim of held or protected funds
- [ ] Client and creator dashboards (active, completed)
- [ ] Authorization tests on every dashboard query
- [ ] Phase review gate passed

## Phase 6 — Communication and moderation

- [ ] One-to-one and commission-linked conversations; read and unread state
- [ ] Only participants can read messages; no public API exposure; rate limits
- [ ] Notifications (in-app and email) and notification preferences
- [ ] Privacy settings for messaging
- [ ] User blocking (D-12)
- [ ] Adult-to-teen direct-message rules and elevated report priority for teen accounts (D-26)
- [ ] Reports: users, listings, artwork, requests, messages; evidence snapshots
- [ ] Moderation queues, content removal, account restrictions and suspension
- [ ] Audit-log viewer; user, listing, and request management; platform statistics
- [ ] Staff two-factor enforced
- [ ] Copyright complaint process
- [ ] Policy pages (terms, privacy, content, copyright)
- [ ] Staff-boundary and block-matrix tests
- [ ] Phase review gate passed

## Phase 7 — Testing and deployment preparation

- [ ] Full regression green on a clean database
- [ ] Authorization matrix complete; registry coverage green
- [ ] Performance review (query plans, N+1 audit, Lighthouse, load baseline)
- [ ] Security review (ASVS Level 2 walk-through, penetration checklist, dependency review, secret and backup drills)
- [ ] Accessibility review (automated plus manual, WCAG 2.2 AA)
- [ ] Deployment documentation: runbooks, environments, migrations and rollback, backup and restore, launch checklist
- [ ] Legal items resolved or explicitly accepted (D-03, D-17, section 11 of the security plan)

## Deployment track (proposed 2026-12-15; the owner approves each step)

Nothing is deployed, nothing is purchased, and no production data exists. See the [deployment guide](./DEPLOYMENT.md) and [production checklist](./PRODUCTION_CHECKLIST.md).

| Item | Status | Note |
| --- | --- | --- |
| D0 Code on GitHub | TESTED | Commit `545ffc8`; GitHub Actions run 1 passed lint, typecheck, unit tests, build, end-to-end, and the audit on Linux |
| D0 README: environment variables, known issues, deployment status | IMPLEMENTED | Documentation |
| D1 Deployment guide | IMPLEMENTED | Documentation only. Vercel and Supabase statements come from their official documentation read on 2026-12-15 and are **unverified on real infrastructure** |
| D1 Production checklist | IMPLEMENTED | Every item starts unchecked unless verified |
| D2 Supabase staging project, separate from production | NOT STARTED | Needs the owner's account and decisions D-36 and D-37 |
| D2 Vercel project, preview wiring, protected production branch | NOT STARTED | |
| D2 Verify on staging: pooler with the `pg` driver, `after()`, the Argon2 binary, the client IP header, Data API off, the `BYPASSRLS` role | NOT STARTED | List in guide section 12 |
| D2 SMTP provider chosen and sandboxed (D-16) | BLOCKED | Waiting on the owner's decision |
| D3 Deployment readiness audit re-run | NOT STARTED | Partial results in guide section 11 |
| D4 Custom domain | NOT STARTED | Buying or configuring a domain needs the owner's approval |
| D4 Production deployment | NOT STARTED | Needs the owner's explicit approval |

## Cross-cutting checks (verified at every phase gate)

- [ ] Every new operation registered with its `access` level and present in the authorization matrix
- [ ] Zod validation on every input; length caps mirrored by CHECK constraints
- [ ] New tables reviewed for constraints, indexes, grants, and deny-all row-level security
- [ ] New endpoints rate-limited; limits documented
- [ ] No secrets in code, logs, or the client bundle; `.env.example` current
- [ ] `npm audit` clean or triaged; dependency changes reviewed
- [ ] Accessibility: labels, focus, keyboard, contrast, reduced motion
- [ ] Loading, empty, error, and confirmation states present
- [ ] Documentation matches reality
- [ ] (From S1) No repository function returns another person's content without a `Viewer`, and every contact or commission action declares its `age` rule
- [ ] (From S3) No moderation record is readable through a public path, and every moderation action has a reason, a case reference, and an audit entry

## Honesty checks (MVP)

- [ ] No payment-protection, escrow, or "secure payment" wording anywhere; standing notice wherever payment status appears
- [ ] No "Follow" label; saved creators are labeled "Save creator"
- [ ] No control for a feature without a working backend (see [roadmap section 5](./ROADMAP.md))
- [ ] `WAITLIST` shown as a status only, with no queue behavior implied
- [ ] Adult-content hosting absent; `ContentRating` has only `SAFE`
- [ ] No wording calls a self-reported age "verified"; labels say self-reported and never rely on color alone
- [ ] No parental-consent workflow, legal text, or "compliant" claim is presented as approved before counsel has reviewed it

## Long-term features (not in the MVP; not scheduled)

Integrated payments, deposits, escrow alternatives, refunds, reviews and ratings, creator verification, subscriptions, featured listings, analytics, waitlists, recommendations, advanced search, multi-language, storefront customization, physical products and shipping, dispute resolution, optional adult-content support. Extension points are in [architecture 16](./ARCHITECTURE.md).
