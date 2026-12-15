# FurMarket — Decision Log

**Last updated:** 2026-12-15 · The owner approved the plan on 2026-12-15 and answered the blocking questions (recorded in the statuses below). **Accepted** means decided. **Proposed** ADRs are the ones still tied to an open decision.

Companion documents: [Architecture](./ARCHITECTURE.md) · [Database design](./DATABASE_DESIGN.md) · [Security and moderation](./SECURITY_AND_MODERATION.md) · [Age safety](./AGE_SAFETY.md) · [Deployment](./DEPLOYMENT.md) · [Roadmap](./ROADMAP.md) · [Checklist](./CHECKLIST.md)

## 1. Open product and platform decisions

Recommended defaults are what the plan assumes if nothing else is said. **Blocking** means Phase 1 cannot proceed without it.

| ID | Decision | Options | Recommended default | Needed by | Status |
| --- | --- | --- | --- | --- | --- |
| D-01 | Authentication library | Better Auth; Auth.js v5 (beta, maintenance mode); Clerk (hosted) | **Better Auth** | Phase 1 (blocking) | **Decided 2026-12-15: Better Auth** |
| D-02 | PostgreSQL for local development and tests (none installed; no Docker or WSL) | `embedded-postgres` package (user space, no admin); PostgreSQL 18 via winget (admin, system-wide); Docker Desktop (needs WSL2 and likely a reboot); hosted dev database; owner-supplied `DATABASE_URL` | **`embedded-postgres`**, development and test only | Before M1.1 | **Owner deferred** (a later prompt will cover Vercel and Supabase). Proceeding with the default for local development and tests; production moves to Supabase per D-15 |
| D-03 | Minimum age for accounts | 18+ self-attested; 13+ self-attested with parental-consent language | **18+ self-attested** for the MVP (lowest legal complexity; revisit with legal advice) | M1.1 sign-up form | **Decided 2026-12-15: 13+ self-attested with parental-consent language.** Still needs legal review. Safeguards in D-26. The age model is refined by D-27 to D-31 (proposed) |
| D-04 | Brand direction (colors, logo, style references) | Owner-supplied; or the proposed warm amber, teal, and plum palette with paw motifs | Proposed palette unless the owner says otherwise | M1.2 | **Decided 2026-12-15:** dark-first using VS Code Dark Modern values; opt-in light theme from Light Modern; temporary brand art with swap points ([architecture section 12](./ARCHITECTURE.md)) |
| D-05 | How listing inquiries work | `DIRECT` request through the request, proposal, commission pipeline (ADR-014); or a plain message thread | **`DIRECT` request** | Phase 3 planning | Open |
| D-06 | Proposal revision rule | One active proposal per creator per request, edits recorded as revisions until decided, may resubmit after withdrawal while the request is open; or multiple parallel proposals | **One active proposal with revision history** | Phase 4 | Open |
| D-07 | Creator confirmation after the client accepts | Commission starts `PENDING` and the creator confirms; or starts `ACCEPTED` immediately | **Creator confirms** (no automatic expiry in the MVP) | Phase 5 | Open |
| D-08 | Commission deliverables | Images and external links only; or arbitrary files (needs malware scanning and multipart uploads) | **Images and links** in the MVP | Phase 5 | Open |
| D-09 | Who can see the request board | Signed-in creators only; or public read-only titles | **Signed-in creators only** (protects clients, limits scraping) | Phase 4 | Open |
| D-10 | Account deletion timing | Immediate after fresh session and emailed confirmation; or a grace period (needs the job queue) | **Immediate**, with confirmation | M1.3 | Open |
| D-11 | Username rules | Length, characters, reserved names, change cooldown, redirects | 3 to 24 characters (letters, digits, underscore), case-insensitive unique, one change per 30 days, old name redirects 90 days and stays reserved | M1.4 | Open |
| D-12 | Block semantics | Blocked user cannot message, inquire, propose, or see the blocker's requests; active commissions unaffected; or stricter | **As described** | Phase 6 | Open |
| D-13 | Content policy lines: what counts as suggestive, limits on violence and gore, AI policy | Owner decision with legal review | Draft policy by Phase 2 start | Before Phase 2 content goes to testers | Open |
| D-14 | Production object storage provider and development storage approach | Supabase Storage (S3-compatible API; a candidate given D-15); Cloudflare R2 (no egress fees); AWS S3; Backblaze B2; MinIO-compatible emulator for dev | Decide at the start of Phase 2, informed by the Supabase follow-up | Phase 2 start | **Direction stated 2026-12-15: Supabase Storage** (the owner's preferred architecture). Confirm at the start of Phase 2, after the Supabase staging project exists |
| D-15 | Hosting target | Self-hosted container platform; Vercel plus managed PostgreSQL; other | Stay portable until Phase 7 | Phase 7 | **Direction stated 2026-12-15: Vercel for hosting and Supabase for PostgreSQL.** The follow-up arrived the same day (GitHub, Vercel, Supabase PostgreSQL and Storage, a future custom domain). The plan and open questions are in the [deployment guide](./DEPLOYMENT.md); ADR-020 records what the design accommodates. Nothing is deployed, and nothing is purchased without the owner's approval |
| D-16 | Production email provider (SMTP) | Any SMTP-compatible provider | Decide before the first deployed environment | End of Phase 1 | Open |
| D-17 | Copyright process: DMCA designated agent and legal review | Owner and counsel | Resolve before public launch | Phase 6 | Open |
| D-18 | Terms of Service and Privacy Policy authorship; legal entity and jurisdiction | Owner and counsel | Resolve before public launch | Phase 6 | Open |
| D-19 | Commission slots | Manual availability status plus a slot limit that only blocks confirmation beyond the limit; or automatic status changes | **Manual status, limit blocks confirmation** | Phase 2 | Open |
| D-20 | Registration at launch | Open; or invite-only closed beta | Decide near Phase 7 | Phase 6 to 7 | Open |
| D-21 | Repository hosting and CI | GitHub with GitHub Actions; other | GitHub Actions assumed | M1.0 | **Decided and in use 2026-12-15:** GitHub (<https://github.com/FiearTheWolfdog/FurMarket>, branch `main`) with GitHub Actions. The first CI run passed lint, typecheck, unit tests, build, and the dependency audit on Linux. The repository is **public** (see D-39) |
| D-22 | License | Proprietary; open source | Owner decision; none added yet | Before code is shared | **Needs attention:** the repository became public on 2026-12-15 with no license. Without one, others may view and fork it on GitHub but have no permission to reuse the code. The owner chooses a license or a proprietary notice |
| D-23 | Moderation staffing and appeals | Who moderates, response targets, appeal reviewer | Minimal appeal path, different reviewer | Phase 6 | Open |
| D-24 | Amendments after acceptance (deadline, price) | Not supported (cancel and recreate); or deadline-extension requests | **Not supported** in the MVP | Phase 5 | Open |
| D-25 | Retention windows | Session IP, audit logs, soft-deleted evidence, backups | As in [database design section 10](./DATABASE_DESIGN.md) | Phase 6 to 7 | Open |
| D-26 | Safeguards for minors on a 13+ platform (follows from D-03) | Self-declared age group (`ADULT` or `TEEN_13_17`) with restrictive defaults for teens and no unsolicited adult-to-teen direct messages; or no age-based behavior | **Self-declared age group with the restrictive defaults** in [security plan section 10.9](./SECURITY_AND_MODERATION.md) | Phase 1 for the data and defaults; Phase 6 for messaging rules | Open; needs legal review. Partly superseded by the proposals D-27 to D-31, which replace the "never public" rule and the two-value age group |
| D-27 | Age data collected at sign-up (proposed 2026-12-15, [age safety plan](./AGE_SAFETY.md)) | (a) keep today's two-answer choice; (b) birth month and year, kept only while the account is a minor, asked before any other personal data; (c) full date of birth | **(b).** It lets minors move to adult automatically at 18, stores almost nothing for adults (used once, never kept), and fits the age-screen guidance. A full date of birth collects more than needed | Start of S1 | Open; legal review |
| D-28 | Existing accounts when the new model arrives | (a) all become `UNKNOWN` until the person completes a short age step; (b) carry over the old self-reported value | **(a),** as Part 3 requires: nothing is auto-classified as an adult. Only development and test accounts exist today | Start of S1 | Open |
| D-29 | What `UNKNOWN` accounts may do | Restricted like minors; treated like adults; blocked until resolved | **Restricted like minors:** browse, save, report, block, and complete age status; no new direct contact, inquiries, proposals, or publishing | S1 | Open |
| D-30 | Who sees age-group labels | Everyone, including logged-out visitors and search engines (Part 4 as written); signed-in members only; only the person and staff | **Signed-in members only.** Showing "13-17" on the open web helps anyone searching for young people, while logged-out visitors cannot interact anyway. Reverses D-26's "never public" only for signed-in viewers | S1 | Open |
| D-31 | Contact and commissions between adults and minors | (a) first contact always structured (inquiry, proposal, or commission), minors may be commission parties with safeguards; (b) as (a) but minors may not enter commissions in the MVP; (c) open contact | **(a) for contact.** For commissions, **(a) or (b)** is the owner's call: (b) is the simplest and lowest legal risk but excludes teen artists. The policy function is built either way | Phase 3 planning (S2 builds the function) | Open; legal review |
| D-32 | Moderation roles, standard of proof, and concurrence | Who decides terminations; whether a second reviewer concurs; the evidence standard; response targets; who reviews appeals while there is one administrator | Admin decides, second reviewer when there are two or more staff; "more likely than not, plus one record beyond the report"; interim review 72 hours, report triage 24 hours for the highest priority, appeal acknowledged in 3 days and decided in 14; an independent trusted reviewer for appeals | Start of S3 | Open |
| D-33 | Ban-evasion scope and retention | Keyed hash of the normalized email only; plus IP signals shown to staff; device fingerprinting | **Email hash only, no fingerprinting, kept 24 months** and lifted on a successful appeal | S3 | Open; legal review |
| D-34 | Sequencing | The age-safety track (S1 to S3) before M1.3; or M1.3 first | **S1, S2, S3, then M1.3 to M1.5.** The age work changes registration and the account tables, and account deletion needs the legal-hold rules | Now | Open; awaiting the owner |
| D-35 | Parental consent for 13 to 17 | Keep the sign-up statement (D-03); add a parent confirmation flow later; require consent before activation | **Keep the statement for the MVP** and get counsel's answer before launch. No parental-consent workflow is built without that answer | Before launch | Open; legal review |
| D-36 | Staging and production separation | Separate Supabase projects with Vercel previews for staging and a protected production branch; Supabase branching; one shared project | **Separate projects.** A shared project risks staging changing production data | Deployment track D2 | Open |
| D-37 | Hosting plans, costs, and the mail provider (with D-16) | Vercel Hobby or Pro; Supabase Free or a paid plan; an SMTP provider | The owner decides and nothing is purchased without approval. A commercial marketplace should read Vercel's current terms before choosing a plan. Supabase's free tier can pause a low-activity project and has fewer backup options | Deployment track D2 | Open |
| D-38 | Delivery of mail that must arrive | Keep `after()` (best effort); a durable outbox drained by a scheduled job | **Outbox** once real mail exists. The version-matched Next.js docs say `after` is best-effort, is not retried, and is not for work that must complete, such as sending email | With D-16, in M1.3 | Open |
| D-39 | Repository visibility | Keep public; make private until launch | The owner created it public. Secrets are verified absent, but the docs describe the security design and the age-safety plans. Consider private until launch, and choose a license (D-22) before keeping it public | Now | Open |

## 2. Architecture decision records

### ADR-001 — Modular monolith on the Next.js App Router
- **Status:** Accepted
- **Decision:** One deployable Next.js application with domain modules and enforced import boundaries.
- **Why:** Matches the spec's stack, keeps deployment simple, and allows strong consistency across proposals, commissions, and moderation in one database.
- **Trade-offs:** Module boundaries are discipline plus lint, not network walls. Split a module out only when measurements demand it.

### ADR-002 — PostgreSQL with Prisma 7
- **Status:** Accepted
- **Decision:** PostgreSQL 17 or 18; Prisma 7 with `@prisma/adapter-pg`; multi-file schema; raw SQL in migrations for partial indexes, CHECKs, `tsvector`, triggers, grants.
- **Why:** Typed client and migrations, plus the Postgres features this domain needs (row locks, partial unique indexes, full-text search).
- **Trade-offs:** Prisma 7 is ESM-only, needs an explicit client `output` and driver adapter, and does not express some constructs natively. Both `prisma` and `@prisma/client` are installed explicitly at version 7 because the CLI's `latest` tag is currently an 8.0 release candidate.

### ADR-003 — Better Auth for authentication
- **Status:** Accepted (D-01, 2026-12-15)
- **Decision:** Better Auth 1.7 with the Prisma adapter, email and password, and email verification. Two-factor and breached-password checks are added in their phases. The admin plugin is **not** used (ADR-023).
- **Why:** Auth.js is in maintenance mode and its maintainers point new projects to Better Auth. Better Auth provides database sessions, email verification, password reset, rate limiting, two-factor, and a Prisma adapter, with peer ranges covering Next.js 16 and Prisma 7.
- **Trade-offs:** Younger ecosystem. Its HTTP endpoints are kept off the public route (ADR-023). Proven in M1.1: registration, verification, sign-in, sessions, and sign-out run against real PostgreSQL in the integration and end-to-end suites.
- **Alternatives:** Auth.js v5 (beta, maintenance mode); Clerk or Auth0 (hosted, vendor lock-in and cost); custom (rejected).

### ADR-004 — Client and creator are capabilities; staff is a role
- **Status:** Accepted
- **Decision:** Creator is derived from an enabled `CreatorProfile`. Only staff use a role column (`user`, `moderator`, `admin`).
- **Why:** One account can be both, and administrative permissions stay separate from creator and client capabilities, as the spec requires.

### ADR-005 — Authorization in services with pure policies; the proxy is coarse only
- **Status:** Accepted
- **Decision:** Every operation goes through a wrapper that declares access, then a service that evaluates pure policies over ownership-scoped queries. `src/proxy.ts` only redirects and sets headers.
- **Why:** Middleware-style authorization has been bypassed in Next.js before (for example CVE-2025-29927). Policies are unit-testable and the registry coverage test guarantees matrix coverage.

### ADR-006 — Direct-to-storage uploads with server-side verification and re-encoding
- **Status:** Accepted
- **Decision:** Presigned PUT into quarantine, then finalize: sniff, validate, decode, re-encode with `sharp`, publish derivatives. SVG and other active formats are rejected. User files are never served from the app origin.
- **Why:** The spec forbids trusting extensions and requires private storage, signed URLs, size limits, and safe processing. Re-encoding removes polyglot payloads and location metadata.

### ADR-007 — Payments abstraction with a manual, informational provider only
- **Status:** Accepted
- **Decision:** A `PaymentProvider` interface with capability flags; the MVP ships only `ManualPaymentProvider` (all flags false). UI copy derives from the flags.
- **Why:** The spec forbids implying funds are held, protected, or processed. Deriving copy from capabilities enforces that by construction.

### ADR-008 — PostgreSQL full-text search behind a `SearchService`
- **Status:** Accepted
- **Decision:** Weighted `tsvector` plus `pg_trgm`, queried with `websearch_to_tsquery`; swappable later.
- **Why:** No paid search service is needed for the MVP, and the interface keeps the upgrade path open.

### ADR-009 — Postgres-backed rate limiter behind an interface
- **Status:** Accepted
- **Decision:** Fixed-window counters in an `UNLOGGED` table, with Better Auth's own limiter on auth routes. Redis can replace the implementation later.
- **Why:** Portable and stateless across instances without new infrastructure. In-memory limits fail with multiple instances.

### ADR-010 — Pinned toolchain: TypeScript `~5.9.3`, Prisma 7.x
- **Status:** Accepted
- **Decision:** Do not adopt TypeScript 7.0.2 (registry `latest`) or Prisma 8.0 RC yet.
- **Why:** `typescript-eslint@8.76.0` and `eslint-config-next@16.5.1` declare `typescript <6.1.0`; Prisma recommends 5.9.x; the `prisma` CLI `latest` tag is an RC that would mismatch `@prisma/client@7`. Revisit at a phase boundary.

### ADR-011 — npm and Node 24 LTS baseline
- **Status:** Accepted
- **Decision:** npm with a committed lockfile and `npm ci` in CI. Node 24 LTS in CI and production; 24 or 26 LTS locally. `engines` requires Node 22.12 or newer.
- **Why:** npm is already installed and works. The toolchain needs Node 22.12 or newer. pnpm remains an optional later move.

### ADR-012 — Money as integer minor units plus currency code
- **Status:** Accepted
- **Decision:** `*_cents integer` with a `currency char(3)` column; USD only in the MVP.
- **Why:** Avoids floating-point error and keeps multi-currency possible.

### ADR-013 — Commission agreements are immutable snapshots
- **Status:** Accepted
- **Decision:** `commissions.agreement` is written once, protected by a trigger, and contains the terms as they stood at acceptance.
- **Why:** The spec requires preserving agreement details even if the listing later changes.

### ADR-014 — Listing inquiries are `DIRECT` requests
- **Status:** Proposed (pending D-05)
- **Decision:** A client inquiry from a listing creates a `DIRECT`-visibility request addressed to that creator and flows through proposals to a commission.
- **Why:** Every commission then has exactly one request and one accepted proposal, so there is a single pipeline to build, secure, and test.
- **Alternative:** Plain message thread plus a "convert to commission" feature (more bespoke logic and a second path into commissions).

### ADR-015 — Development database strategy
- **Status:** Proposed. The owner deferred D-02; this default is used until the Vercel and Supabase follow-up prompt.
- **Decision:** `embedded-postgres` (PostgreSQL 18) for local development and integration tests, started by a project script with data under `.data/` (git-ignored). CI uses a PostgreSQL service container. Production uses managed PostgreSQL.
- **Why:** The development machine has no Docker, WSL, or PostgreSQL, and this route needs no administrator rights or system changes. Tests must run against a real PostgreSQL because the design relies on constraints, locks, and full-text search.
- **Verified:** The Windows binary package (PG 18.7) was downloaded and inspected: it ships `postgres.exe`, `initdb.exe`, `pg_ctl.exe` and the `pg_trgm`, `unaccent`, `citext`, `pgcrypto`, and `btree_gin` extensions the design needs. It does not ship `psql` or `pg_dump`, which the project does not need in development.
- **Trade-offs:** The package is community-maintained and versioned as beta; it must remain a dev-only dependency and must not run from an elevated shell. Switching to native PostgreSQL or Docker later requires only a different `DATABASE_URL`.

### ADR-016 — SFW-only enforced in schema and policy
- **Status:** Accepted
- **Decision:** `ContentRating` exists with the single value `SAFE`; no mature-content path exists in the MVP.
- **Why:** Keeps the door open for a future, gated decision without implementing adult-content hosting.

### ADR-017 — Row-level security is a deny-all shield, not the authorization layer
- **Status:** Proposed
- **Decision:** Authorization stays in the application layer. In addition, every table has `ENABLE ROW LEVEL SECURITY` with **no policies**, and grants to `anon` and `authenticated` are revoked wherever those roles exist. The application database role has `BYPASSRLS`.
- **Why:** Real per-transaction policies need `SET LOCAL` plumbing that is complex with Prisma and pooled connections, and application-layer policies, scoped queries, constraints, and least-privilege roles cover the MVP threat model. The deny-all shield protects against Supabase's Data API exposing Prisma-created tables (ADR-020). Real policies for `messages` and `proposals` can be revisited after Phase 6.

### ADR-018 — Email verification required before sign-in
- **Status:** Accepted
- **Decision:** Unverified accounts cannot start a session.
- **Why:** Every active session belongs to a verified address, which removes a class of states to test and secures posting and messaging by default.

### ADR-019 — Account deletion tombstones the user and runs an erase registry
- **Status:** Proposed (pending D-10)
- **Decision:** Each module implements `eraseUserData`; a schema-introspection test fails if a table referencing users is not covered. Counterparty records stay attributed to "Deleted user".
- **Why:** Guarantees deletion stays complete as the schema grows, while preserving what the other party legitimately needs.

### ADR-020 — Vercel and Supabase readiness
- **Status:** Proposed (owner direction D-15; the owner's follow-up arrived 2026-12-15 and is planned in the [deployment guide](./DEPLOYMENT.md); every Supabase and Vercel behavior is still unverified until a staging project exists)
- **Decision:** Keep the design portable, but validate it against Vercel serverless hosting and Supabase PostgreSQL:
  - Runtime queries use the pooled connection string. Migrations use a direct or session-pooler URL, which `prisma.config.ts` reads.
  - A dedicated application role and a separate migrator role replace the default `postgres` user.
  - The Supabase Data API is disabled, and every table has deny-all row-level security with revoked `anon` and `authenticated` grants (ADR-017). A test asserts both.
  - No long-running workers: background work runs from scheduled endpoints plus a job table claimed with `FOR UPDATE SKIP LOCKED`.
  - Uploads go directly to storage, and request-handling code stays within serverless time and size limits.
  - No `service_role` or other Supabase keys are used or exposed.
- **Why:** Supabase's Prisma guide recommends pooler connections and turning the Data API off when Prisma is the only access path. Its Data API security guide states that new tables in `public` receive default grants for the `anon`, `authenticated`, and `service_role` roles, and that existing tables keep their grants.
- **Trade-offs:** Slightly more migration SQL. Plan limits (function duration, cron frequency) and pooler behavior with the `pg` driver are confirmed in the follow-up prompt.

### ADR-021 — Strict nonce-based CSP; every page renders per request; Cache Components not enabled
- **Status:** Accepted (implemented and tested in M1.0)
- **Decision:** `src/proxy.ts` issues a fresh CSP nonce on every request, so every page renders per request (the root layout awaits `connection()`). `cacheComponents` and `partialPrefetching`, which the Next.js 16.5 template enables, are left off.
- **Why:** The official Next.js CSP guide states that nonces require dynamic rendering and that partial prerendering is incompatible with nonce-based CSP. A strict script policy is a core part of the XSS defense this project's security requirements call for, and most pages are personalized.
- **Trade-offs:** No static optimization or CDN page caching, and more server work per request. The experimental SRI hash-based CSP is the escape hatch, to be evaluated in the Phase 7 performance review.

### ADR-022 — Argon2id for password hashing
- **Status:** Accepted (implemented and tested in M1.1)
- **Decision:** Passwords are hashed with Argon2id through `@node-rs/argon2` (memory 19,456 KiB, 2 passes, 1 lane; input NFKC-normalized) and wired into Better Auth with `emailAndPassword.password.hash` and `verify`. A test asserts that stored hashes are `$argon2id$` strings.
- **Why:** OWASP's Password Storage Cheat Sheet ranks Argon2id first and lists m=19456, t=2, p=1 as one of its minimum configurations. Better Auth's built-in scrypt (N=2^14, r=16, p=1) does less CPU work (N·r·p of 262,144) than any scrypt configuration OWASP lists (655,360 to 1,048,576).
- **Trade-offs:** A native module (prebuilt binaries install cleanly on Windows, and the package is on Next.js's server-external list). Parameters should be re-benchmarked on the production host in Phase 7, and hashes upgraded at next sign-in if they change.

### ADR-023 — Server Actions are the only entry to authentication
- **Status:** Accepted (implemented and tested in M1.1)
- **Decision:** Sign-up, sign-in, and sign-out run only through Server Actions built with `defineAction`. The public `/api/auth/[...all]` route forwards exactly one path, `GET /api/auth/verify-email` (the link in the confirmation email); every other path answers 404 and no other HTTP method is exported. Better Auth's admin plugin is not installed: staff bans and role changes will be our own audited services (Phase 6).
- **Why:** Better Auth's own HTTP endpoints know nothing about our domain rules (age group, username, creating the profile and policy acceptances in the same flow, Postgres rate limits, uniform error messages, audit events). Exposing them would create a second, weaker way in.
- **Trade-offs:** Calls to `auth.api.*` from server code skip Better Auth's HTTP rate limiter, so `defineAction` applies our own. Any future feature that needs a browser-facing endpoint (OAuth callbacks, passkeys) must be added to the allowlist deliberately, with a test.

### ADR-024 — Real-stack test layers with throw-away databases
- **Status:** Accepted (implemented in M1.1)
- **Decision:** Three layers, all against the same shape of database a deployment has. Unit tests (Vitest) cover pure logic and wrappers with injected dependencies. Integration tests (Vitest) start a throw-away embedded PostgreSQL per run, create the real migrator and least-privilege app roles, apply the real migrations through the Prisma CLI, and exercise real Better Auth flows as the app role. End-to-end tests (Playwright, Chromium) run the production build against its own throw-away database, read "sent" email from the file mailbox, and give every test its own client address through the trusted proxy header so rate limits are never shared. Every Playwright test that uses the shared page fixture also fails on any Content-Security-Policy violation. An authorization matrix test fails when a registered operation has no declared access level.
- **Why:** The design depends on constraints, role privileges, row-level security, and real session cookies, none of which a mock can prove.
- **Trade-offs:** Slower than mocks (integration about 20 seconds, end-to-end about 50 seconds today). Playwright starts web servers before its global setup, so `scripts/e2e/serve.ts` starts the database and the app together and is stopped by Playwright; its data directory is recreated on every start. Better Auth skips some checks when `NODE_ENV` is `test`, so anything that must hold in production (callback URL validation, forged-origin rejection) is also asserted in the end-to-end layer against the production build, and `disableOriginCheck` is set explicitly so the integration layer does not depend on the environment. The shared Playwright page fixture also fails a test on any uncaught exception or browser console error.

### ADR-025 — Temporary override of `effect` for a published advisory
- **Status:** Accepted, temporary
- **Decision:** `package.json` overrides `effect` to 3.22.6.
- **Why:** `prisma` 7.10.1 depends on `@prisma/config`, which pins `effect@3.20.0`, affected by GHSA-7589-6fvf-x4pw (ReDoS in `Schema.TemplateLiteral`, fixed in 3.22.1). Prisma uses `effect` only in its CLI's configuration loader, which does not decode untrusted input, but it is installed alongside `@prisma/client`, and a known-vulnerable version should not ship when a patched release of the same major exists. `npm audit` reports 0 vulnerabilities with the override, and `prisma generate`, `validate`, and `migrate deploy` plus the full suite pass.
- **Remove when:** a Prisma 7 patch release depends on `effect` 3.22.1 or later. Re-check at every dependency update.

### ADR-026 — Theme from a cookie rendered by the server, not `next-themes`; self-hosted fonts
- **Status:** Accepted (implemented and tested in M1.2). Supersedes the `next-themes` line in the architecture plan.
- **Decision:** The theme choice (`dark`, `light`, `system`) is stored in a plain preference cookie, `furmarket-theme`. The root layout reads it on the server and renders `<html data-theme>`, and the CSS switches palettes on that attribute. `system` is handled in CSS with `prefers-color-scheme`. The cookie value is validated against the three allowed values, so a tampered value falls back to dark. Fonts are Inter (body) and Nunito (headings), self-hosted from the OFL-licensed Fontsource packages through `next/font/local`, so no request ever goes to a font service.
- **Why:** `next-themes` avoids a flash of the wrong theme by injecting an inline script, which the strict nonce-based CSP (ADR-021) would need to allow for. Because every page already renders per request, the server can simply write the right attribute into the HTML. This needs no script, no nonce plumbing, and no hydration mismatch, and the first paint is correct.
- **Trade-offs:** A first-party cookie carries one preference (disclosed in the privacy draft). The error page that replaces the whole layout cannot read it and uses dark. A signed-in person's choice is per browser, not per account, until profile settings can store it (Phase 1, M1.4).

### ADR-027 — Confirmation mail runs after the response, with a per-address cap
- **Status:** Accepted (implemented and tested in M1.1 review; survival on Vercel unverified)
- **Decision:** Auth emails are scheduled with Next's `after()` and are never awaited by the request (falling back to a plain detached promise outside a request, as in scripts and tests). Every confirmation email, whether triggered by sign-up or by an unverified sign-in, passes one shared limit of 5 per address per hour, and the message never repeats text the registrant typed.
- **Why:** Awaiting mail would make "this address already has an account" respond measurably slower than "new account" (enumeration). On serverless hosts, work that outlives the response can be frozen mid-send, and `after()` is the supported way to keep it alive. Sign-up already allowed 3 per address per hour per request path, but sign-in sends a confirmation for any correct password, so someone who pre-registered a stranger's address could flood it from several IP addresses. One cap on the recipient closes that. The registrant's display name is untrusted and the address is unproven, so echoing it would let anyone put their own words in a FurMarket-branded message to a stranger.
- **Trade-offs:** If the cap is hit the email is silently skipped (logged without the address), so the sign-in message no longer promises a fresh link. Real delivery needs the mail provider decision (D-16).

### ADR-028 — Registration takes a minimum time, and unconfirmed accounts expire
- **Status:** Accepted (implemented and tested after the M1.1 security review)
- **Decision:** Every registration, however it ends, takes at least 250 ms (`withMinimumDuration`). An account whose email is not confirmed within 7 days is removed, together with its policy acceptances, which frees its username and address. Housekeeping runs from about one registration in a hundred, before anything that depends on the submitted email, so it adds no timing signal; staff accounts and accounts with audit history are never removed.
- **Why:** A new address measurably took about 5 ms longer than one that already had an account, because only a new one creates a profile, which is a signal for finding out whether an address is registered. A response floor is the standard answer. Without expiry, anyone could hold usernames, or a stranger's address, indefinitely by registering them without confirming.
- **Trade-offs:** About 230 ms of added latency on a rare flow. The floor only hides the difference while the real work stays below it, so it has to be re-measured on production hardware (Phase 7). With no scheduled job yet, the clean-up piggybacks on registrations; a scheduled job can call the same exported function later.

### ADR-029 — Age classification is a three-value, server-maintained model with a stated basis
- **Status:** Proposed (needs D-27 to D-29; not built)
- **Decision:** Every account has a classification of `MINOR`, `ADULT`, or `UNKNOWN` in an `age_profiles` row, with a `basis` of `SELF_ATTESTED` or `STAFF_CONFIRMED`. `VERIFIED` is deliberately not a value yet: adding it takes a migration, which needs the owner's approval of a verification method first. A missing row means `UNKNOWN`. Only the age-safety module changes a classification, and a deferred constraint trigger refuses a change that has no matching `age_status_events` row.
- **Why:** The owner's requirements say self-attestation is not verification, that nothing is auto-classified as an adult, and that classification must not be user-editable. Failing toward `UNKNOWN` means no bug or half-finished step can leave an account less protected. The basis lets the interface tell the truth about how sure we are.
- **Trade-offs:** A new table and a trigger. Existing accounts need a one-time age step (D-28).

### ADR-030 — One age policy module, applied through viewer-scoped queries and action declarations
- **Status:** Proposed (not built)
- **Decision:** `src/modules/age-safety/` holds pure functions (`visibleToViewer`, `canView`, `canInteract`, `canTransact`). Repository functions that return other people's content require a `Viewer` that only `getViewer()` can build, so leaving it out is a compile error. `defineAction` gains an `age` declaration for contact and commission actions, and the registry test fails if one is missing. A database CHECK refuses adult-only flags on non-adult rows. One scenario suite runs against every registered surface.
- **Why:** The risk is not the rule, it is the one query that forgets it. Compile-time, registry-time, database-time, and test-time guards each catch what the others miss. Counts, facets, and suggestions use the same filter so hidden accounts are not revealed by a number.
- **Trade-offs:** Every repository read gains a parameter. Surfaces that do not exist yet can only be tested at the policy and database level until they are built, which the checklist tracks openly.

### ADR-031 — Age data minimization: birth month and year, only while a minor
- **Status:** Proposed (needs D-27; not built)
- **Decision:** Ask for birth month and year first, before any other personal data. Adults' values are used once and never stored. Minors' values are kept only to move them to `ADULT` automatically and are deleted at that moment. The age counts as reached from the first day of the month after the birthday month, so the system is never early and at most about a month late.
- **Why:** Automatic age-up needs some birth data, but an exact date or an adult's age is not needed, and keeping less is safer and simpler to defend. The two-step flow follows the FTC's published age-screen guidance (counsel to confirm).
- **Trade-offs:** A person can be treated as a minor for up to a month after turning 18. Counsel may prefer something different.

### ADR-032 — The Trust and Safety core is built before more features
- **Status:** Proposed (needs D-32; not built)
- **Decision:** Milestone S3 builds reports (including the age category), cases with append-only notes and evidence, restrictions and suspension enforced in the action runner, termination records, appeals, blocked identifiers, and the audit extensions, with two-factor for staff. `reports`, `moderation_actions`, and `account_restrictions` move forward from Phase 6.
- **Why:** Age rules without enforcement and due process are incomplete, and the roadmap already says messaging without abuse tools is not acceptable. Building the account-level core first means every later surface has something to report into.
- **Trade-offs:** A large milestone before the marketplace features, and an admin area earlier than planned.

### ADR-033 — Ban evasion is limited by a keyed email hash, not by fingerprints
- **Status:** Proposed (needs D-33; not built)
- **Decision:** A terminated account's normalized email is stored only as an HMAC-SHA-256 hash with a server-side key, in `blocked_identifiers`, with an expiry. Registration answers as it always does, so the block cannot be probed. No device fingerprinting. IP addresses are staff hints only.
- **Why:** Fingerprinting is invasive, easy to defeat, and produces false positives. A keyed hash keeps addresses out of a leaked database.
- **Trade-offs:** A determined person can use another email address. The docs say so.

### ADR-034 — Each environment checks its own fingerprint at startup
- **Status:** Proposed (needs D-36; not built)
- **Decision:** A required `APP_ENV` (`development`, `test`, `staging`, `production`) and a one-row table written by the environment's bootstrap script must agree, and the app refuses to start otherwise. Staging and production use separate Supabase projects, secrets, and mail sandboxes.
- **Why:** The most damaging staging mistake is connecting it to production data. A mismatch check turns a quiet disaster into a failed start.
- **Trade-offs:** One more variable and one more bootstrap step per environment.

### ADR-035 — Mail that must arrive goes through a durable outbox, not `after()`
- **Status:** Proposed (needs D-38; not built). When built it supersedes the "after the response" part of ADR-027.
- **Decision:** When real mail exists (D-16), a message is written to an outbox table in the same transaction as the event that needs it, and a scheduled job sends it with retries. `after()` may nudge the job but is not relied on.
- **Why:** The version-matched Next.js documentation says `after` is best-effort, runs in the same process, is not retried, and stops at the route's maximum duration, and that work that must complete, such as sending email, belongs in a background job. A lost verification, security, or moderation notice is a real harm.
- **Trade-offs:** A scheduled job is needed (Vercel's free plan allows cron only once a day, so a faster schedule needs a paid plan or another scheduler), and a small delay in delivery.
