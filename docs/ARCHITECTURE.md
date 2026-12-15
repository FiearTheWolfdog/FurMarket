# FurMarket — Architecture

**Status:** Plan approved by the owner on 2026-12-15 (per-decision status in [DECISIONS.md](./DECISIONS.md)) · **Last updated:** 2026-12-15

Companion documents: [Database design](./DATABASE_DESIGN.md) · [Security and moderation](./SECURITY_AND_MODERATION.md) · [Age safety](./AGE_SAFETY.md) · [Deployment](./DEPLOYMENT.md) · [Roadmap](./ROADMAP.md) · [Checklist](./CHECKLIST.md) · [Decisions](./DECISIONS.md)

## 1. Understanding of the platform

FurMarket is one web application with three experiences on a single account system.

| Experience | Who | Core jobs |
| --- | --- | --- |
| Client | Anyone who wants creative work | Browse creators and listings, post commission requests, review private proposals, manage commissions |
| Creator | Artists, fursuit makers, 3D/VRChat/VTuber creators, animators, writers, designers, programmers, merchandise makers | Show a portfolio, publish service listings, answer requests with proposals, deliver commissions |
| Staff | Moderators and administrators | Triage reports, remove content, restrict accounts, audit activity |

One person can be a client and a creator at the same time. "Creator" is a capability switched on from an existing account, not a separate account type. Staff permissions are a separate axis (section 7.2).

Four product loops:

1. **Discover.** Public directories of creators and listings. The request board is for signed-in creators (decision D-09).
2. **Request, proposal, commission (core feature).** A client posts a request. Creators submit private proposals. The client shortlists and accepts exactly one, inside one database transaction. Acceptance creates a commission that preserves the agreed terms.
3. **Listing, inquiry.** A client reaches a creator from a listing. Proposed: an inquiry is a `DIRECT` request addressed to that creator, so every commission has exactly one request and one accepted proposal (ADR-014, pending approval).
4. **Safety.** Report, triage, action, audit; plus blocking, account restrictions, and copyright complaints.

**MVP boundaries (deliberate non-goals).** SFW-only. No live payments (payment status is informational; the UI must never imply funds are held or protected). No video. No reviews, subscriptions, featured placements, escrow, refunds, physical products, multi-language support, or adult content. Extension points for these are in section 16.

## 2. Architectural principles

1. **Modular monolith.** One Next.js deployable with domain modules and enforced import boundaries. Split into services only when measurements demand it.
2. **Server-side authority.** Every read and write is authorized on the server, by construction (section 7.2). Hiding UI is cosmetic.
3. **Capabilities, not roles, for client and creator.** Only staff use a role column.
4. **Agreements are snapshots.** A commission copies the terms it was agreed under. Later edits to a listing, request, or creator's terms never change it.
5. **Honest UI.** Nothing is rendered that does not work. Unbuilt features are absent, not shown as disabled promises. Payment copy derives from provider capabilities (section 11).
6. **The database enforces what code promises.** Uniqueness, state invariants, and "one accepted proposal per request" are constraints, not only application checks.
7. **Secure defaults, fail closed.** Missing production configuration stops the app at boot instead of degrading silently.
8. **Portable by default.** 12-factor configuration, container-friendly build, S3-compatible storage, SMTP-compatible mail, no vendor-specific runtime features.
9. **Small, replaceable seams.** Storage, mail, search, rate limiting, jobs, and payments sit behind interfaces so providers can change without touching domain code.

## 3. Technology decisions

Versions were verified against the npm registry and official documentation on 2026-12-15 (see section 18).

| Concern | Decision | Verified | Rationale and alternatives |
| --- | --- | --- | --- |
| Runtime | Node.js 24 LTS for CI and production; 24 or 26 LTS locally | 24.24.0 "Krypton", 26.15.0 "Lithium"; local machine has 26.14.0 | The toolchain needs Node 22.12 or newer (Vitest 5, jsdom 31, file-type 22) |
| Framework | Next.js App Router | 16.5.1 | Server Components and Actions keep one deployable; server rendering for public profiles and listings. Alternatives: separate API plus SPA (more moving parts), React Router (fewer batteries) |
| UI | React | 19.3.1 | Required by Next.js 16 |
| Language | TypeScript `~5.9.3`, `strict` | 5.9.3 (registry `latest` is 7.0.2 and is **not** used) | See finding 4 below |
| Styling | Tailwind CSS 4 with CSS-variable design tokens, compiled by the `@tailwindcss/turbopack` loader (the Next.js 16.5 template's setup) | 4.3.5 | Alternatives: CSS Modules, vanilla-extract |
| Components | Radix primitives (`radix-ui`) + `class-variance-authority` + `tailwind-merge`, owned in `src/components/ui` (shadcn/ui pattern) | radix-ui 1.8.4 | Accessible behavior (focus management, ARIA) without a corporate look. Alternatives: MUI or Chakra (heavy, opinionated look) |
| Database | PostgreSQL 17 or 18 (minimum 16); Supabase-managed in production (D-15) | winget offers 16, 17, 18; embedded-postgres ships 18.7 | Full-text search, partial indexes, row locks, JSONB, `pg_trgm` |
| ORM | Prisma 7 with `@prisma/adapter-pg`; raw SQL migrations for what Prisma cannot express | `@prisma/client` 7.10.1; CLI must be pinned to 7.x | Typed client and migrations. Alternatives: Drizzle or Kysely (more SQL control, more tooling to own) |
| Authentication | Better Auth with admin, two-factor, and breached-password plugins | 1.7.30 | See finding 1 below. Alternatives: Auth.js (maintenance mode), Clerk or Auth0 (hosted lock-in) |
| Validation | Zod 4, shared by forms, actions, and env parsing | 4.6.7 | Single schema language across boundaries |
| Object storage | Any S3-compatible service through AWS SDK v3 | 3.1190.0 | S3, Cloudflare R2, Backblaze B2, and MinIO share the API. Provider choice is deferred to Phase 2 (D-14) |
| Images | `sharp` for re-encoding and derivatives; `file-type` for magic-byte sniffing | 0.35.6; 22.3.0 | libvips is safer and faster than shelling out to ImageMagick |
| Email | `Mailer` interface; SMTP implementation with `nodemailer`; file-based mailer for dev and tests | 10.6.7 | Provider-agnostic |
| Logging | `pino` with redaction | 10.4.0 | Structured JSON logs |
| Tests | Vitest (unit, integration); Playwright with `@axe-core/playwright` (E2E, accessibility) | 5.1.2; 1.66.0; 4.14.1 | As specified |
| Lint and format | ESLint, typescript-eslint, eslint-config-next, Prettier | 10.17.0; 8.76.0; 16.5.1; 3.10.3 | See finding 5 below |
| Package manager | npm, lockfile committed, `npm ci` in CI | 11.21.3 | Already installed. pnpm is an optional later upgrade |
| Hosting (planned) | Vercel for the app and Supabase for PostgreSQL (owner direction, D-15; details in a later prompt) | Supabase Prisma and Data API guidance checked | The design stays portable but is validated against both (ADR-020) |
| Local PostgreSQL | `embedded-postgres` for dev and test only (owner deferred D-02, so this default applies) | 18.7.0-beta.19 | No Docker, WSL, or `psql` on the development machine; see ADR-015 |

### Verified findings that changed the plan

1. **Auth.js is in maintenance mode.** The Better Auth team took over maintenance in September 2025, keeps shipping security patches, and recommends Better Auth for new projects. `next-auth@latest` is still 4.24.15 and v5 never left beta (`5.0.0-beta.32`). Better Auth covers what the spec lists: email verification, password reset, revocable database sessions, rate limiting, two-factor authentication, and breached-password checks (it also ships admin and ban tooling, which we deliberately do not use, ADR-023). Its peer ranges accept Next.js 16 and Prisma 7. Runtime behavior was proven in M1.1 against real PostgreSQL.
2. **The `prisma` CLI `latest` tag points at a release candidate** (`8.0.0-rc.43`) while `@prisma/client` latest is 7.10.1. An unpinned `npm install prisma` would mismatch the client. We install `prisma@7` and `@prisma/client@7` explicitly and stay on 7.x until 8.0 is generally available and its upgrade guide has been reviewed.
3. **Prisma 7 changes the code shape.** It is ESM-only, requires the `prisma-client` generator with an explicit `output` path, requires a driver adapter (`@prisma/adapter-pg`), moves connection settings to `prisma.config.ts`, and the `pg` pool has no connection timeout by default, so pool settings must be explicit.
4. **TypeScript 7 is not usable yet.** `typescript-eslint@8.76.0` and `eslint-config-next@16.5.1` declare `typescript <6.1.0`, and Prisma recommends 5.9.x. We pin `~5.9.3` and revisit 6.0.x or 7 when the lint toolchain supports it.
5. **ESLint 10 works with the Next.js 16.5.1 toolchain, with benign peer warnings.** Next's own project template ships `eslint ^10` with `eslint-config-next@16.5.1`. npm warns that three nested plugins (`eslint-plugin-react`, `-import`, `-jsx-a11y`) declare peers only up to ESLint 9, but they run correctly under 10 (lint passes, and deliberate violations are caught), so the planned ESLint 9.39 fallback was not needed. Revisit if a plugin release drops support.
6. **Next.js 16 renamed `middleware` to `proxy`.** We use `src/proxy.ts` only for coarse concerns (security headers, CSP nonce, early redirects) and never as the sole authorization layer.
7. **Better Auth rate limiting needs explicit proxy configuration.** It reads `X-Forwarded-For` by default and is disabled in development, and server-side `auth.api` calls bypass it. We configure its client-address header from `TRUSTED_PROXY_HEADER` only, route its storage into our Postgres limiter, and apply our own limits in `defineAction` (section 7.4).
8. **Supabase exposes new `public` tables through its Data API by default.** Its documentation states that new tables in `public` receive default grants for the `anon`, `authenticated`, and `service_role` roles and that existing tables keep their grants. Its Prisma guide recommends turning the Data API off when Prisma is the only access path and connecting through the pooler. With Vercel and Supabase as the direction (D-15), every table therefore gets deny-all row-level security and revoked Data API grants, and a test asserts it (ADR-017, ADR-020).
9. **The Next.js 16.5 template enables `cacheComponents` and partial prefetching, which conflict with strict CSP.** The official CSP guide states that nonce-based CSP requires dynamic rendering and that partial prerendering is incompatible with nonces. We keep the strict nonce policy, render every page per request, and do not enable Cache Components (ADR-021). The experimental SRI hash-based CSP is the escape hatch if static rendering becomes valuable.
10. **`next dev` writes an `AGENTS.md` for AI coding agents.** Next.js maintains marked blocks in it (read the bundled docs; act on security-upgrade reminders). We keep those blocks untouched and put project rules above them. The version-matched Next.js docs ship in `node_modules/next/dist/docs/`.

## 4. System overview

```mermaid
flowchart LR
    Browser["Browser"] -->|HTTPS| Proxy["proxy.ts: per-request CSP nonce, coarse redirects"]
    Proxy --> Entry["Server Components, Server Actions, Route Handlers"]
    Entry --> Wrap["defineAction wrapper: session, Zod, rate limit, restrictions"]
    Wrap --> Service["Module service: use cases, policies, transactions"]
    Service --> Repo["Repository: Prisma plus raw SQL"]
    Repo --> PG[("PostgreSQL")]
    Service --> Storage["StorageProvider: S3-compatible"]
    Service --> Mail["Mailer: SMTP"]
    Service --> Jobs["JobQueue"]
    Service --> Pay["PaymentProvider: manual only in MVP"]
    Browser -. "direct upload via presigned URL" .-> Storage
```

- **Reads.** Server Components call a module's `queries`, which go through repositories. Results are DTOs shaped for the viewer, never raw rows containing private fields.
- **Writes.** Server Actions and route handlers are thin. The `defineAction` wrapper performs: session, Zod parse, rate limit, restriction check, service call, error mapping. The service runs the use case in a transaction, evaluates policies, and writes audit and notification rows atomically.
- **Route handlers** exist only where actions cannot serve: the auth catch-all, upload intent and finalize, job triggers, and health checks. Mutating route handlers verify `Origin` explicitly.
- **Uploads** go directly from the browser to object storage through presigned URLs. Bytes are validated before anything is published (section 8).

## 5. Domain modules

| Module | Responsibility | Phase |
| --- | --- | --- |
| `accounts` | Registration glue, account settings, security emails, account deletion | 1 |
| `profiles` | Public profile, privacy settings, username rules | 1 |
| `creators` | Creator capability, availability (status and slots), terms, rights affirmation | 2 |
| `media` | Upload intents, validation, processing, variants, signed URLs | 2 |
| `taxonomy` | Categories, tags, skills | 2 |
| `portfolio` | Items, collections, featured work, ordering | 2 |
| `listings` | Service listings, packages, lifecycle | 3 |
| `search` | PostgreSQL search behind a `SearchService` interface | 3 |
| `saved` | Saved creators, listings, requests | 3 and 4 |
| `requests` | Client requests, direct invitations, request board | 4 |
| `proposals` | Submit, edit, withdraw, shortlist, accept, decline | 4 |
| `commissions` | State machine, timeline, updates, revisions, deliverables | 5 |
| `messaging` | Conversations, messages, read state | 6 |
| `notifications` | In-app and email notifications, preferences | 6 |
| `moderation` | Reports, actions, restrictions, copyright complaints, blocks | 6 (age-safety core pulled forward, proposed: milestone S3) |
| `admin` | Staff dashboards (composition only, no domain logic of its own) | 6 |
| `age-safety` | **(Proposed, S1 and S2)** Age classification, age-status events, the four Age Preferences, and the one age policy (`visibleToViewer`, `canView`, `canInteract`, `canTransact`) that every other module must use. [Age safety plan](./AGE_SAFETY.md) | S1 to S2 |

Each module has the same internal layout:

```text
modules/<name>/
  index.ts        public API: the only thing other modules and routes may import
  actions.ts      Server Actions (thin)
  queries.ts      read models for Server Components
  service.ts      use cases and transactions
  policies.ts     pure authorization functions
  repository.ts   the only file allowed to touch Prisma
  schemas.ts      Zod schemas shared by forms and actions
  components/     feature UI
```

## 6. Directory structure

```text
Furry Website/                      repository root, package name "furmarket"
├── .github/workflows/ci.yml        lint, typecheck, tests, build, E2E, audit
├── docs/                           this documentation set
├── prisma/
│   ├── schema/                     multi-file Prisma schema, one file per domain
│   ├── migrations/                 SQL migrations, including hand-written partial indexes, FTS, CHECKs
│   └── seed.ts                     dev-only seed; refuses to run in production
├── prisma.config.ts
├── public/                         static assets only; never user uploads
├── scripts/                        admin bootstrap, dev database control, env check
├── src/
│   ├── app/                        routing layer only: thin pages, layouts, wiring
│   │   ├── (marketing)/            landing, policies (terms, privacy, content, copyright)
│   │   ├── (auth)/                 sign in, register, verify email, forgot and reset password
│   │   ├── (public)/               creator/[username], listings, requests, search
│   │   ├── (app)/                  signed-in area: dashboard, messages, notifications, settings
│   │   ├── admin/                  staff-only area with its own layout and guards (Phase 6)
│   │   ├── api/                    auth catch-all, upload intent/finalize, job triggers, health
│   │   └── error.tsx, not-found.tsx, global-error.tsx
│   ├── components/
│   │   ├── ui/                     design-system primitives
│   │   ├── brand/                  temporary logo mark and art, swappable for final artwork
│   │   ├── layout/                 header, navigation, footer, shells
│   │   └── common/                 app-wide composites
│   ├── modules/                    domain modules (section 5)
│   ├── server/                     server-only infrastructure shared by modules
│   │   ├── auth/  authz/  db/  storage/  media/  email/
│   │   └── rate-limit/  audit/  jobs/  payments/  logging/  http/
│   ├── lib/                        isomorphic helpers with no secrets
│   ├── config/                     env.ts (Zod), limits, site constants
│   ├── styles/                     globals.css with Tailwind theme tokens
│   └── proxy.ts                    Next.js 16 proxy
├── tests/
│   ├── integration/                DB-backed tests
│   ├── authz/                      authorization boundary matrix
│   ├── e2e/                        Playwright
│   └── helpers/                    factories, test database, dev mailbox reader
└── .env.example                    every variable, placeholder values only
```

Unit tests are colocated next to the code (`*.test.ts`).

**Import rules**, enforced by ESLint (`no-restricted-imports` or boundaries plugin) and the `server-only` package:

- `app/**` and `components/**` may import a module's `index.ts`, `components/ui`, `lib`, and `config`. They must not import `server/db`, `@prisma/client`, or any `repository`.
- `modules/*` may import `server/*`, `lib`, `config`, and other modules only through their `index.ts`.
- `server/*` never imports from `modules` or `app`. Domain policies live in modules; `server/authz` holds only the generic `Actor` and `Decision` types and helpers.
- Client Components cannot import server-only code; `import "server-only"` makes a violation a build error.

## 7. Cross-cutting design

### 7.1 Authentication and sessions

- Email and password, hashed with **Argon2id** (ADR-022).
- Password policy follows NIST 800-63B: length 10 to 128, no composition rules, checked against breached passwords (Better Auth `haveIBeenPwned` plugin, k-anonymity; M1.3).
- **Email verification is required before sign-in.** Every active session therefore belongs to a verified address, which removes a whole class of "unverified user" states to test.
- Sessions are database-backed and revocable. Cookies are `HttpOnly`, `SameSite=Lax`, and `Secure` with the `__Secure-` prefix whenever the site is served over https (which the environment check requires everywhere except loopback). Initial lifetime: 7 days with 1-day sliding refresh. A "fresh session" window (10 minutes) gates sensitive actions: change email or password, delete account, enable two-factor. No cookie cache at first, so revocation is immediate. Users can list and revoke their sessions (M1.3).
- Sign-up and sign-in return uniform responses so account existence cannot be enumerated (password reset follows in M1.3). Sign-up for an existing email answers exactly like a new one and emails the real owner instead; emails are sent after the response, and every registration takes at least 250 ms, so neither the content nor the timing differs (ADR-027, ADR-028).
- Accounts whose email is not confirmed within 7 days are removed, which frees their username and address; the confirmation link itself lasts 24 hours and signing in asks for a fresh one (ADR-028).
- Sign-up, sign-in, and sign-out run only through Server Actions; the public auth route forwards a single path (ADR-023).
- Staff must use TOTP two-factor before reaching `/admin` (Phase 6). The first administrator is created by a script run with database access, never through the UI.
- Social login is out of scope for the MVP (account-linking risk). Discord is the likely first provider later.

### 7.2 Authorization

Two independent axes:

- **Client and creator are capabilities.** Client: signed in, verified, not restricted. Creator: client plus an enabled `CreatorProfile` with a recorded rights affirmation and no creator restriction.
- **Staff is a role** (`user`, `moderator`, `admin`) stored on the user, writable only through the admin service. No input schema accepts `role`. Staff actions happen only in the admin area, require a reason, and are audit-logged. Staff cannot act on their own content or commissions.

Enforcement, defense in depth:

1. **Wrappers.** `defineAction` and `defineRoute` make "authenticated, validated, rate-limited" the default. Each declares its `access` level explicitly (`public`, `user`, `creator`, or `staff`) and registers itself.
2. **Scoped queries plus pure policies.** Repositories load resources scoped to the actor wherever possible (for example `where: { id, clientId: actor.userId }`). Policies are pure functions `(actor, resource) => Decision`, unit-testable without a database.
3. **404 over 403.** Private resources return not-found to unauthorized actors so existence is not leaked.
4. **Import boundaries** (section 6) keep UI code away from the database.
5. **Registry coverage test.** A test fails if any registered action or route lacks an entry in the authorization matrix (see the security document).
6. **Database backstops.** Constraints and least-privilege database roles (section 14).
7. **`proxy.ts` is coarse only.** It redirects anonymous users away from the signed-in area and gates `/admin` early. Next.js has had middleware authorization-bypass advisories (for example CVE-2025-29927), so the real checks always run in server code.

Illustrative shape (not final code):

```ts
// modules/proposals/policies.ts: pure and unit-testable
export function canViewProposal(actor: Actor, p: ProposalAuthzView): Decision {
  if (actor.kind === "anonymous") return deny("unauthenticated");
  if (p.creatorId === actor.userId || p.requestOwnerId === actor.userId) return allow();
  return deny("not-a-party");
}
```

Staff access to proposal or message content is not part of normal dashboards. It happens only through an explicit, reasoned, audit-logged action tied to a report or dispute.

### 7.3 Validation and errors

- Zod at every boundary: Server Action input, route handlers, environment. Schemas are strict (unknown keys rejected), trim and NFC-normalize text, and cap every length. Database CHECK constraints mirror the caps.
- Error taxonomy: `ValidationError` (field errors for forms), `AuthenticationError`, `AuthorizationError` (rendered as not-found for private resources), `ConflictError` (concurrent or stale state), `RateLimitError` (with retry-after), `DomainRuleError` (user-facing business rule). Anything else becomes a generic message plus an error id that is logged. Stack traces, SQL, and internals never reach the client.
- Forms use Server Actions with `useActionState` for progressive enhancement. Field errors are linked with `aria-describedby` and an error summary receives focus.

### 7.4 Rate limiting and abuse controls

- `RateLimiter.consume(key, policy)` interface. MVP implementation: Postgres-backed atomic upsert counters (fixed window), keyed by `user:{id}` and `ip:{trusted-ip}`. A Redis implementation can replace it later without touching callers.
- The client IP comes only from a header named in configuration (`TRUSTED_PROXY_HEADER`), never from an arbitrary `X-Forwarded-For`.
- Better Auth's own limiter protects auth endpoints (configured per path). App-level policies cover messaging, proposals, requests, reports, uploads, and search. Initial values are in the security document.
- Responses use HTTP 429 with `Retry-After`. Repeated violations are logged and can trigger a temporary restriction.
- Spam foundations: email verification before posting, new-account throttles, link limits in early messages, a honeypot field, and an optional CAPTCHA (Better Auth `captcha` plugin with a privacy-friendly provider) if abuse appears.

### 7.5 Logging, audit, and observability

- `pino` JSON logs with a request id. Redaction covers authorization headers, cookies, passwords, and tokens. Message bodies and proposal contents are never logged.
- `AuditLog` is append-only and records privileged and security-relevant events, written in the same transaction as the change.
- `GET /api/health/live` (process) and `GET /api/health/ready` (database). The Next.js instrumentation hook keeps OpenTelemetry available later. Error-tracking provider is undecided.

### 7.6 Configuration and secrets

- `src/config/env.ts` parses `process.env` with Zod through a memoized `getEnv()`, and `src/instrumentation.ts` calls it when the server starts (not during `next build`), so a bad production configuration stops the server at boot. Production-required keys have no defaults; development defaults apply only when `NODE_ENV` is not `production`; `APP_URL` must be https in production except on loopback hosts.
- Only a tiny allowlist is public (`NEXT_PUBLIC_*`: app URL and name). A test asserts no secret-shaped variable is public.
- `.env.example` documents every key with placeholder values. A test asserts it matches the schema.
- Secrets are never committed (`.gitignore` blocks `.env*` except the example), never logged, and rotate by redeploy. CI will run secret scanning (gitleaks).

### 7.7 Money, time, and identifiers

- **Money:** integer minor units plus ISO 4217 code (`price_cents`, `currency`). MVP is USD-only; the schema is currency-ready. Formatting uses `Intl.NumberFormat`.
- **Time:** all event times are `timestamptz` in UTC. Calendar deadlines are `date`. Display uses the viewer's time zone.
- **Identifiers:** UUIDv7 primary keys (time-ordered for index locality), never sequential public ids. Public slugs: usernames (case-insensitive unique) and listing slugs derived from the title plus a short id.
- **Text:** UTF-8, NFC-normalized, no HTML stored in user text, rendered as plain text with line breaks. Markdown is deferred until a sanitization pipeline exists.

### 7.8 Background work and email

- `JobQueue` interface. The MVP implementation is a Postgres job table claimed with `FOR UPDATE SKIP LOCKED` and run by secret-protected scheduled endpoints (Vercel Cron or any scheduler), because serverless hosting has no long-running workers. A long-running worker (for example pg-boss) remains an option if the app later moves to containers. Needed for orphaned-upload cleanup, stored-media deletion after account deletion, email retries, and later digests.
- `Mailer` interface with an SMTP implementation. In development, emails are written to `.data/mailbox` (read by dev tooling and E2E tests). Production boot fails without mail configuration. Auth emails are not awaited inside auth hooks, so response timing does not reveal whether an account exists.
- **Proposed change (ADR-035):** the version-matched Next.js documentation says `after()` is best-effort, runs in the same process, is not retried, and stops at the route's maximum duration, and that work that must complete, such as sending email, belongs in a background job. When real mail exists (D-16), messages that must arrive go through a durable outbox written in the same transaction as the event and drained by a scheduled job. Vercel's free plan allows cron only once a day, which affects the schedule (deployment guide section 9).
- **Account deletion** (Phase 1): fresh session plus emailed confirmation, then one transaction runs every module's `eraseUserData(tx, userId)`: PII and user-owned content are deleted, the user row becomes a tombstone (random non-routable email, `deleted_at`), sessions are revoked, and rows needed by counterparties (commissions, shared conversations) stay attributed to "Deleted user". Deletion is blocked while the user has non-terminal commissions. A test introspects the Prisma schema and fails if a table referencing users is not covered by an erase handler. Stored media is deleted through the job queue.

### 7.9 Age policy and trust and safety (proposed)

Not built; see the [age safety plan](./AGE_SAFETY.md) and [security plan section 13](./SECURITY_AND_MODERATION.md).

- **One module decides.** `age-safety` answers who may see and contact whom. Other modules never read the classification or the preferences themselves; they call its functions (section 5).
- **Hard to forget.** Read paths that return other people's content take a required `Viewer`. Write paths declare an `age` rule in `defineAction`, and the registry test fails if a contact or commission action lacks one (ADR-030).
- **Fails toward safe.** A missing age record means `UNKNOWN`, the most restrictive value (ADR-029).
- **Account state is checked in the runner.** Before a handler runs, the actor's active restrictions are checked, so a suspended person cannot act through any route (milestone S3).
- **Investigation records have no public path.** Cases, evidence, appeals, and blocked identifiers are reachable only through a staff-only module, with the same deny-all protection as every table (ADR-017, ADR-032).

## 8. Media pipeline

```mermaid
sequenceDiagram
    participant C as Browser
    participant A as App server
    participant S as Object storage
    C->>A: createUploadIntent(purpose, declared type, size)
    A->>A: authorize, check limits, create MediaAsset PENDING_UPLOAD
    A-->>C: presigned PUT URL for a private quarantine key
    C->>S: PUT bytes
    C->>A: finalizeUpload(assetId)
    A->>S: HEAD, then ranged GET of first bytes
    A->>A: sniff real type, verify size and dimensions
    A->>S: GET object for decode and re-encode with sharp, metadata stripped
    A->>S: write derivatives, keep original private
    A->>A: MediaAsset READY, or REJECTED plus audit entry
    A-->>C: asset ready
```

**Rules**

- The declared MIME type and file extension are never trusted. The real type is determined from magic bytes and by fully decoding the image.
- Initial allowed inputs: JPEG, PNG, WebP, GIF (static or animated). Initial limits (configurable, validated at boot): 10 MB static, 20 MB animated, 50 megapixels (via `sharp` `limitInputPixels`), 300 frames, per-user storage quota and daily upload count. SVG, HTML, PDF, and archives are rejected because they carry active content.
- Output is always re-encoded, which strips EXIF and GPS metadata (orientation is applied first). Variants are generated for responsive display (thumbnail, medium, large, plus a static poster for animations).
- Storage keys are server-generated random identifiers. User-supplied filenames never reach a storage key or a header.
- **Size enforcement** layers: declared size at intent; signed constraints where the provider supports them; `HEAD` verification at finalize with reject-and-delete on mismatch; lifecycle rule purging unfinalized quarantine objects after 24 hours.
- Three logical areas with separate policies: `quarantine/` (private, write-only via presigned PUT), `private/` (originals, request attachments, deliverables; read only through signed GET URLs of 5 minutes or less after an authorization check), `public/` (derivatives for public galleries, unguessable keys, immutable cache headers).
- User-uploaded bytes are never served from the application's own origin. Public derivatives are served from a separate cookie-less domain or CDN.
- `canAccessMedia(actor, asset)` resolves access by purpose to the parent entity's policy (request attachment follows the request policy; deliverable follows commission participants).
- **Video-ready:** `MediaKind.VIDEO` is reserved, `PROCESSING` is a first-class status, and processing steps sit behind a `MediaProcessor` interface so a transcoding worker can be added later. The MVP rejects video at intent time.
- **Rights and AI disclosure:** each portfolio item stores a timestamped rights affirmation and an AI usage value (`NONE`, `AI_ASSISTED`, `AI_GENERATED`). The SHA-256 of each upload is stored to support takedown re-upload checks later.

## 9. Search and discovery

- PostgreSQL full-text search: weighted `tsvector` columns with GIN indexes, `websearch_to_tsquery` to parse user input safely, `ts_rank_cd` for relevance, and `pg_trgm` for fuzzy and prefix matching on names and titles. English configuration for prose, `simple` for usernames and display names (no stemming).
- Filters: category, keywords, tags, price range, availability, creator specialties, delivery time. Sorting: newest, recently updated, price, relevance.
- Pagination is keyset (cursor) for stable sorts, with a capped window for relevance sorting. Query length and page size are capped.
- Raw SQL for search lives in each module's repository using tagged-template `$queryRaw`. `$queryRawUnsafe` is banned by lint.
- Everything sits behind a `SearchService` interface so Meilisearch, Typesense, or OpenSearch can replace it later without UI changes. No paid external service is required for the MVP.
- Recommendations foundation: a clean taxonomy (categories, tags, skills), saved items, and saved creators. Interaction events are deferred until a privacy review.

## 10. Messaging and notifications

- One-to-one `DIRECT` and `COMMISSION` conversations. Membership is a join table so authorization is a single indexed lookup. Read state is a per-participant last-read marker, not a per-message flag.
- Block checks run inside the send transaction. Reporting a message captures the content as evidence, so deletion after reporting does not erase it.
- Initial delivery uses polling (15 to 30 seconds while the tab is visible). Server-Sent Events can follow; WebSockets are not required and would complicate portable hosting.
- Notifications are rows (`type`, actor, subject, `read_at`) rendered from templates. Email notifications follow per-category preferences. Preferences ship in Phase 6, when there are notification types to configure.
- Messaging is never exposed through a public API. Staff read messages only through reported-content review, audit-logged with a reason.
- Attachments are a future extension: the schema leaves room for `message_attachments` referencing `MediaAsset`, with no UI until the pipeline supports it.

## 11. Payments abstraction

```ts
// Illustrative
interface PaymentProvider {
  readonly id: string; // "manual" in the MVP
  readonly capabilities: {
    holdsFunds: boolean;
    processesPayments: boolean;
    supportsRefunds: boolean;
  };
}
```

The MVP ships only a `ManualPaymentProvider` with every capability `false`. A commission's `payment_status` is a self-reported note. UI copy reads provider `capabilities`, so the interface cannot claim escrow, protection, or processing unless a real provider says it can. Required standing notice: "Payment is arranged directly between client and creator. FurMarket does not process, hold, or protect payments."

A future provider adds its own tables (payment intents, payouts, refunds), a webhook route, and reconciliation. Only provider tokens and identifiers are stored; card or bank details never touch this system.

## 12. Frontend and design system

- **Tokens.** CSS variables for color roles (page, chrome, raised surface, text, muted text, border, primary, link, focus, and success, warning, danger, info), radius, spacing, and elevation, with dark and light sets. Contrast targets WCAG 2.2 AA: 4.5:1 for text and 3:1 for UI components and focus indicators. A unit test computes the ratio of every token pair so a palette change cannot silently fail AA.
- **Direction (D-04, decided).** Dark-first. The default theme uses the VS Code **Dark Modern** values (page `#1F1F1F`, chrome `#181818`, raised `#202020`, border `#2B2B2B`, text `#CCCCCC`, muted `#9D9D9D`, primary `#0078D4`, link `#4daafc`, focus `#0078D4`). An opt-in **light** theme derives from VS Code **Light Modern** (page `#FFFFFF`, chrome `#F8F8F8`, border `#E5E5E5`, text `#3B3B3B`, primary `#005FB8`). Values come from the VS Code theme files and are adjusted only where WCAG AA fails (for example error text on the light theme); each adjustment is documented in the token file. Soft rounded shapes and generous spacing keep it friendly rather than IDE-like.
- **Furry-inspired elements, kept subtle.** Paw logo mark, paw-print list bullets and dividers, a paw loading spinner, playful empty-state copy, an optional ear-notch avatar frame. Decorative SVGs are `aria-hidden`. Motion respects `prefers-reduced-motion`. **All brand art is temporary:** it lives behind `src/components/brand/` (logo mark, favicon, empty-state art) so final artwork replaces it without touching feature code.
- **Typography.** Self-hosted through `next/font/local` from the OFL-licensed Fontsource packages (no third-party requests): Nunito for headings (friendly, rounded) and Inter for body text (highly legible). Latin only for now; other scripts fall back to the system font (ADR-026).
- **Theming.** Dark by default. Light and System are user choices stored in a cookie that the server reads and renders into `<html data-theme>`, so the first paint is right without a script (ADR-026; `next-themes` was dropped because its anti-flash script conflicts with the strict CSP).
- **Responsive.** Mobile-first. Layouts verified at phone, tablet, and desktop widths. Navigation collapses into an accessible menu.
- **Components** (all in `src/components/ui`, built once and reused). Built in M1.2 and exercised in the dev-only gallery at `/dev/components`: Button, ButtonLink, IconButton, Field with TextField, TextareaField, and SelectField, CheckboxField, RadioGroupField, SwitchField, FormErrorSummary, Dialog, ConfirmDialog, Toast, Tabs, DropdownMenu, Alert, Badge and StatusBadge, Card, Avatar, Skeleton, Spinner, EmptyState, ErrorState, Pagination, ThemeToggle, plus layout shells (`SiteHeader`, `SiteFooter`, `SkipLink`, `PageContainer`). **Not built yet:** Tooltip and Breadcrumbs, which arrive with the first feature that needs them. Dialog, menu, and tabs follow the ARIA authoring patterns on the platform's own `<dialog>` and Popover API, so focus handling, Escape, and focus return come from the browser; the arrow-key behaviour is ours and is tested in a real browser.
- **State patterns.** Every data view defines loading (skeleton), empty (explains what to do next), error (retryable, safe message), and confirmation (destructive actions) states.
- **Accessibility rules.** Programmatic labels, visible focus, keyboard-operable everything, `autocomplete` attributes on credential fields, accessible names for icon buttons, live regions for toasts, no color-only status, minimum touch target of 44 px.

## 13. Testing and quality gates

| Layer | Tool | Scope |
| --- | --- | --- |
| Unit | Vitest | Policies, validators, formatters, state machines, rate-limit math |
| Integration | Vitest and real PostgreSQL | Services and repositories, constraints, transactions, search queries, upload pipeline with malicious fixtures |
| Authorization | Vitest and real PostgreSQL | Table-driven matrix of operation by actor type, plus the registry coverage test |
| Concurrency | Vitest and real PostgreSQL | N parallel accepts on one request produce exactly one winner (Phase 4 onward) |
| End to end | Playwright | Critical journeys per phase, auth flows, security headers |
| Accessibility | `@axe-core/playwright` plus manual keyboard and screen-reader passes | Every page and component |
| Security hygiene | `npm audit`, gitleaks, ESLint rules | Every pull request |

**Definition of done** for any feature: implemented; server-side authorization and validation in place; tests including negative and authorization cases pass; accessibility checked; documentation and [checklist](./CHECKLIST.md) updated; no placeholder UI; reviewed.

**Single local gate:** `npm run check` runs lint, typecheck, tests, and build. CI runs the same plus E2E and audit.

## 14. Environments and deployment

- **Local:** Next.js dev server; PostgreSQL per ADR-015; dev mailer writing to `.data/mailbox`; storage approach decided at the start of Phase 2.
- **CI:** GitHub Actions assumed (D-21): Node 24, a Postgres service container, jobs for lint, typecheck, unit and integration, build, E2E, and audit.
- **Staging and production (direction: Vercel hosting and Supabase PostgreSQL, D-15):** the Next.js app on Vercel (a container image from `output: "standalone"` stays an option for self-hosting). PostgreSQL with **two dedicated roles** instead of the default `postgres` user: a migrator for DDL, and an app role with DML only and no `UPDATE` or `DELETE` on append-only tables, which needs `BYPASSRLS` because every table has deny-all row-level security (ADR-017). Runtime connections use the pooler; migrations use a direct or session-pooler URL. The Supabase Data API is switched off and no Supabase client keys are used. Also: object storage plus a separate media domain; an SMTP provider; secrets from the platform secret store; migrations as an explicit release step (`prisma migrate deploy`); backups with a documented restore drill (Phase 7). Scheduled work runs from cron-triggered endpoints (section 7.8). The [deployment guide](./DEPLOYMENT.md) has the step-by-step plan, the compatibility review of this stack against Vercel and Supabase, and the checks that must be proven on a real staging project (nothing is deployed yet).

## 15. Scalability plan

Scale in this order, driven by measurement rather than guesswork:

1. **Database first.** Indexes for the hot paths in the database document, keyset pagination, explicit pool settings, a managed pooler if connections run short, then read replicas.
2. **Stateless app instances.** Sessions and rate-limit counters live in the database (Redis later), so instances scale horizontally.
3. **Media through a CDN.** Images dominate bandwidth. Public derivatives use immutable URLs.
4. **Background worker split** once processing or email volume warrants it.
5. **Search upgrade** through the `SearchService` seam.
6. **Partitioning** by time for `audit_logs`, `notifications`, and `messages` when volume demands it.
7. **Caching** with Next.js cache tags for public pages. Authorized or personalized data is never cached across users.

## 16. Long-term extension points

| Future feature | Where it plugs in |
| --- | --- |
| Integrated payments, deposits, refunds, escrow alternatives | A real `PaymentProvider`; new tables (payment intents, payouts, refunds); webhook route; `payment_status` becomes provider-driven |
| Reviews and ratings | `reviews` keyed to a completed commission, one per party, so trust anchors to real work |
| Creator verification | `creator_profiles.verified_at` plus a verification-requests table |
| Subscriptions, featured listings | Subscription and placement tables billed through the provider |
| Creator analytics | Event table plus aggregates, after privacy review |
| Commission waitlists | `waitlist_entries` per creator. `WAITLIST` exists today as a display state only |
| Personalized recommendations | Taxonomy, saves, and interaction events |
| Advanced search | `SearchService` adapter |
| Multi-language | i18n library (for example next-intl), `locale` on users, translated taxonomy |
| Storefront customization | Validated design-token JSON per creator; never arbitrary CSS |
| Physical products and shipping | Products, orders, shipments; shipping addresses stored separately and encrypted |
| Dispute resolution | A disputes table. The commission `DISPUTED` state already exists |
| Video | `MediaKind.VIDEO` and a transcoding worker behind `MediaProcessor` |
| Optional adult content | Extend `ContentRating`; requires age assurance, policy, legal, and payment-provider review first. Not scheduled |

## 17. Concerns register

| Area | Concern | Mitigation | Where |
| --- | --- | --- | --- |
| Security | Broken access control (reading others' proposals, messages, files) | Scoped queries, pure policies, 404-over-403, matrix and registry tests | 7.2, security doc |
| Security | Malicious uploads | Pipeline in section 8, fixtures in tests | 8 |
| Security | Account takeover | Breached-password check, rate limits, uniform responses, fresh sessions, staff two-factor | 7.1 |
| Security | XSS and CSRF | No HTML stored, CSP with nonces, SameSite plus Origin checks | security doc |
| Security | Supply chain | Lockfile, `npm ci`, audit in CI, pinned Prisma 7, review install scripts | security doc |
| Scalability | Media bandwidth | Separate media origin plus CDN, immutable derivatives | 8, 15 |
| Scalability | Hot queries and N+1 | Defined indexes, keyset pagination, read models with explicit `select` | database doc |
| Scalability | Rate-limit store | Postgres now, Redis behind the same interface later | 7.4 |
| Moderation | Report volume and triage | Priority queue by reason, SLA targets, bulk tools | security doc |
| Moderation | Content sexualizing minors, impersonation, stolen or undisclosed AI art | Zero-tolerance escalation path, copyright process, rights affirmation, AI disclosure | security doc |
| Moderation | Staff abuse | Two-factor, mandatory reasons, audit log, no self-moderation, least privilege | 7.2 |
| Database | Double acceptance of proposals | Row lock plus partial unique index, concurrency test | database doc |
| Database | Drift in denormalized fields (starting price, counters) | Updated in the same transaction, periodic reconcile job | database doc |
| Database | Prisma gaps (partial indexes, `tsvector`, `FOR UPDATE`) | Raw SQL isolated in repositories and migration files | database doc |
| Database | Connection exhaustion | Explicit pool config, pooler if needed | 3, 15 |
| Delivery | Toolchain churn (Next 16, Prisma 7, TypeScript peers) | Pinned versions, M1.0 and M1.1 spikes before building on them | roadmap |

## 18. Verification log

Facts below were checked on 2026-12-15 and drove the decisions above.

| Fact | Source |
| --- | --- |
| next 16.5.1, react 19.3.1, tailwindcss 4.3.5, zod 4.6.7, vitest 5.1.2, @playwright/test 1.66.0, sharp 0.35.6, file-type 22.3.0, better-auth 1.7.30, @prisma/client 7.10.1, @prisma/adapter-pg 7.10.1 | npm registry `latest` dist-tags |
| `create-next-app@16.5.1` template: `eslint ^10`, `eslint-config-next 16.5.1`, `@tailwindcss/turbopack` loader, `cacheComponents` and `partialPrefetching` enabled | Template generated locally with `--skip-install` |
| Nonce-based CSP needs dynamic rendering; partial prerendering is incompatible with nonces; SRI hash-based CSP is experimental; development needs `unsafe-eval` | nextjs.org/docs/app/guides/content-security-policy |
| `error.js` and `global-error.js` receive `error` and `retry` | nextjs.org/docs/app/api-reference/file-conventions/error |
| `agentUpgrade` defaults to `security`, `agentFeedback` defaults to `false`; `next dev` manages marked blocks in `AGENTS.md` | `node_modules/next/dist/server/config-schema.js`, `config-shared.js`, `lib/generate-agent-files.js` |
| github.com's TLS chain is not trusted from the development machine (`SEC_E_UNTRUSTED_ROOT` in Windows and git; `SELF_SIGNED_CERT_IN_CHAIN` in Node); registry.npmjs.org, nodejs.org, and the Playwright CDN work | Local command output |
| `prisma` `latest` = 8.0.0-rc.43; `prev` = 7.10.1 | npm registry dist-tags |
| typescript `latest` 7.0.2; newest releases below 6.1.0 are 5.9.3 and 6.0.3 | npm registry |
| typescript-eslint 8.76.0 and eslint-config-next 16.5.1 peer `typescript >=4.8.4 <6.1.0` | npm registry peerDependencies |
| next-auth `latest` 4.24.15, `beta` 5.0.0-beta.32 | npm registry dist-tags |
| better-auth 1.7.30 peers: next 14 to 16, prisma and @prisma/client 5 to 7 | npm registry peerDependencies |
| Auth.js is maintained by the Better Auth team; new projects are recommended to start with Better Auth | better-auth.com/blog/authjs-joins-better-auth (Sep 22, 2025) |
| Better Auth docs index lists Admin, Two-Factor, Have I Been Pwned, Captcha, rate limiting, session management, Prisma adapter, Next.js integration | better-auth.com/docs/llms.txt (1.7.x) |
| Better Auth rate limiter: defaults, per-path rules, `X-Forwarded-For` trust, disabled in development, bypassed by server-side `auth.api` | better-auth.com/docs/concepts/rate-limit |
| Prisma 7: ESM, `prisma-client` generator with required `output`, driver adapters required, `prisma.config.ts`, pg pool defaults differ | prisma.io/docs/guides/upgrade-prisma-orm/v7 |
| Next.js 16: `middleware` deprecated and renamed `proxy` | nextjs.org/docs/app/api-reference/file-conventions/proxy |
| Node.js 24.24.0 (Krypton) and 26.15.0 (Lithium) are LTS | nodejs.org/dist/index.json |
| Local machine: Node 26.14.0, npm 11.21.3, git 2.51.2, Python 3.15.2, winget 1.30; no Docker, psql, pnpm, yarn, or WSL | Local command output |
| winget offers PostgreSQL 16, 17, 18 and Docker Desktop 4.102.0 | `winget search` |
| embedded-postgres 18.7.0-beta.19 and 19.0.0-beta.20 published | npm registry |
| The `@embedded-postgres/windows-x64` 18.7.0-beta.19 tarball contains `postgres.exe`, `initdb.exe`, `pg_ctl.exe` and the `pg_trgm`, `unaccent`, `citext`, `pgcrypto`, `btree_gin` extensions; no `psql` or `pg_dump` | Tarball downloaded and listed locally |
| Prisma supports `@default(uuid(7))` (since 5.18), generated by the Prisma runtime rather than the database | Prisma 5.18.0 release notes |
| All six Mermaid diagrams in `docs/` parse with Mermaid 12.4.1 | Local validation script |
| Supabase Prisma guide: dedicated role with `bypassrls`; session pooler (5432) for server deployments, transaction pooler (6543) for serverless; separate direct URL for migrations; turn the Data API off when only Prisma is used | supabase.com/docs/guides/database/prisma |
| Supabase Data API: new `public` tables receive default grants for `anon`, `authenticated`, `service_role` on existing projects; existing tables keep their grants | supabase.com/docs/guides/api/securing-your-api |
| VS Code Dark Modern and Light Modern color values | microsoft/vscode `extensions/theme-defaults/themes/dark_modern.json` and `light_modern.json` |
