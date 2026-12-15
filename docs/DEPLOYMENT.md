# FurMarket — Deployment Guide

**Status: PROPOSED guide. Nothing is deployed.** Written 2026-12-15 for the owner's preferred architecture: GitHub, Vercel, Supabase PostgreSQL, Supabase Storage, and a custom domain later. It does not assume that any Vercel or Supabase account exists.

**Rules that apply to every step.** No public deployment, no purchase (plans, domains, mail service), no production data change or migration, and no custom-domain setup without the owner's explicit approval. Never disable TLS certificate verification, even if a connection fails.

**How sure is this guide?** Vercel and Supabase behavior below comes from their official documentation, read on 2026-12-15. **None of it has been exercised on real infrastructure.** Section 12 lists what must be proven on a staging project before anyone relies on it.

Companion documents: [Production checklist](./PRODUCTION_CHECKLIST.md) · [Architecture section 14](./ARCHITECTURE.md) · [Decisions](./DECISIONS.md) (D-14 to D-16, D-36 to D-38, ADR-020, ADR-034, ADR-035) · [Security plan](./SECURITY_AND_MODERATION.md) · [Roadmap section 9](./ROADMAP.md)

## 1. Overview

```text
 Developer machine ──push──► GitHub (main) ──► GitHub Actions: checks only, never deploys
                                  │
                                  ├──► Vercel Preview deployments ("staging") ──► Supabase STAGING project
                                  └──► Vercel Production (only when approved) ──► Supabase PRODUCTION project
 Custom domain (later) ──► Vercel Production         Mail: an SMTP provider (decision D-16)
```

| Piece | What it does for FurMarket | Why this one |
| --- | --- | --- |
| GitHub | Stores the code, runs the automated checks | Already in use (<https://github.com/FiearTheWolfdog/FurMarket>) |
| Vercel | Runs the Next.js app on demand ("serverless") | First-party home of Next.js; preview deployments per branch |
| Supabase PostgreSQL | The database | The owner's choice; FurMarket uses it as plain PostgreSQL |
| Supabase Storage | Uploaded artwork, from Phase 2 | Owner's preference (D-14); decided at Phase 2 |
| SMTP provider | Sends account emails | Not chosen yet (D-16). **A hard blocker:** production refuses to start with the file-based dev mailer |

**Principles.** Staging and production are separate projects with separate secrets. Secrets live only in the hosting platforms' secret stores. Migrations are a deliberate step, never part of the build. A deployment can be rolled back, but a database change cannot be rolled back by redeploying code (section 8).

## 2. Compatibility review: does the real project fit?

"Expected" means the documentation says it should work. Nothing here is "verified" until section 12 passes.

| Component | Finding | State |
| --- | --- | --- |
| Next.js 16.5.1 on Vercel | First-party platform. The per-request CSP nonce in `src/proxy.ts` makes every page dynamic (ADR-021), which Vercel supports | Expected; CI proves the production build on Linux |
| Node version | `engines` says 22.12 or newer; `.nvmrc` says 24. Set the Vercel project to Node 24.x | To set |
| Build | `npm run build` runs `prisma generate` then `next build`; `postinstall` also generates the client. CI built it on Ubuntu | Verified on Linux (CI) |
| Prisma 7 with `@prisma/adapter-pg` and `pg` | Works over TCP. On serverless it must use a **pooled** connection. Supabase documents that its transaction-mode pooler does not support prepared statements; whether the `pg` driver's queries are affected is untested | **Unverified** (section 12, item 1) |
| TLS to the database | Supabase documents `sslmode=verify-full` with its downloadable root certificate. Our database client (`src/server/db/client.ts`) passes only the connection string and a pool size, with no `ssl` option | **Unverified.** If verification needs Supabase's root certificate, a small code change adds an environment variable holding the certificate (public, not secret) and passes `ssl: { ca, rejectUnauthorized: true }`. It would get its own ADR and test. **Never** `rejectUnauthorized: false` |
| `embedded-postgres` | A development dependency used by local and CI tests only. It never runs in production | Compatible |
| `@node-rs/argon2` (password hashing) | A native module with a Linux build. The Playwright job on Ubuntu signs people up and in, which uses it | Verified on Linux (CI); **unverified on Vercel's runtime** |
| Cookies and origins | `__Secure-` cookies over https. `APP_URL` must be the exact public origin. Each Vercel Preview deployment has its own URL, so test sign-up on a stable staging address, not a one-off preview URL | Needs care |
| Client IP for rate limits | `TRUSTED_PROXY_HEADER` names the header the platform controls. Vercel's documentation says it **overwrites** `X-Forwarded-For` to prevent spoofing, and our reader takes the first entry. Use `x-forwarded-for`. The hint in `src/config/env.ts` mentions `x-real-ip`, which Vercel does not guarantee, so that message should be corrected | Expected; verify with a forged header (section 12, item 6) |
| Logging | `pino` JSON to standard output goes to Vercel Runtime Logs. The Hobby plan keeps 1 hour and Pro 1 day, so a log drain or external service is needed before launch | Needs a decision before launch |
| Mail | The file transport cannot work on Vercel and is refused in production | **Blocker** (D-16) |
| Work after the response | `after()` is best-effort and not retried, per the version-matched Next.js docs | Replace with an outbox (ADR-035) |
| Scheduled jobs | Vercel's free plan allows cron only once a day; Pro allows once a minute | Affects ADR-035 (D-37) |
| Component gallery | `ENABLE_COMPONENT_GALLERY` must never be set in production. Make the Vercel build command `npm run build && npm run check:build-routes` so a build that contains it fails | To set |
| Uploads | None exist. Nothing depends on local disk except the dev mailer | N/A until Phase 2 |
| Data API | Not used. FurMarket connects straight to PostgreSQL. Disable it in Supabase and keep the deny-all row-level security (ADR-017) | To set |

## 3. Environment variables and secrets

| Variable | Where it is set | Notes |
| --- | --- | --- |
| `APP_URL` | Vercel, per environment | The canonical https origin, no trailing slash. A wrong value breaks email links and origin checks |
| `DATABASE_URL` | Vercel, per environment, **Sensitive** | Runtime connection as `furmarket_app` through the pooler (section 4.4) |
| `DATABASE_POOL_MAX` | Vercel | Keep small (for example 3). Every serverless instance holds its own pool |
| `MIGRATION_DATABASE_URL` | **Not** in Vercel. Only on the machine or CI job that runs migrations | The migrator role must never be reachable from the running app |
| `AUTH_SECRET` | Vercel, per environment, **Sensitive** | A different 32+ character random value per environment, so a session from one cannot work in another |
| `TRUSTED_PROXY_HEADER` | Vercel | `x-forwarded-for` on Vercel (verify) |
| `MAIL_TRANSPORT`, `MAIL_FROM`, SMTP settings | Vercel, **Sensitive** | The SMTP transport and its variables do not exist yet (D-16) |
| `LOG_LEVEL` | Vercel | `info` |
| `APP_ENV` (proposed, ADR-034) | Vercel | `staging` or `production`; must match the database's fingerprint |
| `IDENTIFIER_HMAC_KEY` (proposed, ADR-033) | Vercel, **Sensitive** | Different per environment |
| `CRON_SECRET` (proposed) | Vercel, **Sensitive** | Protects the scheduled endpoints |
| `ENABLE_COMPONENT_GALLERY` | **Never set** | Development and the end-to-end build only |

Rules: variables are scoped to Production, Preview, or Development in Vercel, so staging values never reach production. Nothing secret is ever prefixed `NEXT_PUBLIC_`. If a secret is exposed, rotate it. `.env.local` is for local development only and is git-ignored.

## 4. Supabase (owner's Part 26)

### 4.1 What FurMarket uses

PostgreSQL: yes. Storage: from Phase 2. Supabase Auth, the REST and GraphQL Data API, Realtime, and Edge Functions: **no**. Authentication is Better Auth, and authorization is in the application with a deny-all database shield (ADR-017). The browser never talks to Supabase, so no Supabase key is ever sent to a browser.

### 4.2 Create the projects (the owner does this; nothing is purchased by the assistant)

1. Sign up at supabase.com and enable two-factor authentication on the account.
2. Create an organization and choose a plan. This is decision D-37. Supabase documents that free-plan projects with low activity can be paused after 7 days, and that Point-in-Time Recovery is an add-on for shorter recovery points. A production database should not be on a plan that pauses it.
3. Create **`furmarket-staging`** first. Pick the region closest to where Vercel will run the app, and a long random database password kept in a password manager.
4. In the project's settings, **turn off the Data API** (confirm the exact menu on the day). With it off, Supabase documents that none of the generated endpoints respond, regardless of grants or row-level security.
5. Create **`furmarket-production`** later, only at launch time, the same way.

### 4.3 Create the two database roles (once per project)

FurMarket uses two roles instead of the all-powerful `postgres` user: `furmarket_migrator` (can change the schema) and `furmarket_app` (can only read and write rows). Locally the bootstrap script `scripts/db/embedded.ts` does this. On Supabase it is a one-time script in the SQL editor. **This is a draft, not yet run on Supabase.**

```sql
-- Run as the project's postgres role. Replace the two passwords with long random values.
CREATE ROLE furmarket_migrator LOGIN PASSWORD '<<migrator-password>>' NOSUPERUSER NOCREATEROLE NOCREATEDB;
CREATE ROLE furmarket_app      LOGIN PASSWORD '<<app-password>>'      NOSUPERUSER NOCREATEROLE NOCREATEDB BYPASSRLS;

REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO furmarket_migrator;
GRANT USAGE ON SCHEMA public TO furmarket_app;

ALTER DEFAULT PRIVILEGES FOR ROLE furmarket_migrator IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO furmarket_app;
```

Things to check on the day, because they are assumptions today:

- Whether the `postgres` role in Supabase is allowed to create a role with `BYPASSRLS`. **If it is refused, stop.** Do not quietly fall back to the `postgres` role. The alternative (explicit row-level policies for the app role) is a design change that needs its own decision.
- That the platform's `anon` and `authenticated` roles do not hold `CREATE` on the `public` schema: `SELECT has_schema_privilege('anon','public','CREATE'), has_schema_privilege('authenticated','public','CREATE');` should return false and false.
- Every migration ends with `SELECT furmarket_secure_public_tables();`, which enables row-level security on every table and revokes the platform API roles' grants. Supabase documents that existing tables keep their grants, so this explicit revoke is what protects them.

### 4.4 Connection strings

Supabase documents three ways in, and the IPv4/IPv6 detail matters:

| Use | Connection | Notes |
| --- | --- | --- |
| **App at runtime** (`DATABASE_URL`) | Transaction-mode pooler, port 6543: `postgresql://furmarket_app.<project-ref>:<password>@<pooler-host>:6543/postgres` | Built for serverless. Supabase documents that its shared pooler in this mode does not support prepared statements. **Try this first and prove it works (section 12, item 1)**. The fallback is the session-mode pooler on port 5432 with a small `DATABASE_POOL_MAX` |
| **Migrations** (`MIGRATION_DATABASE_URL`) | Session-mode pooler, port 5432: `furmarket_migrator.<project-ref>@<pooler-host>:5432`, or the direct connection | The direct connection is IPv6-only unless the project has the IPv4 add-on. The shared pooler works over IPv4. Migrations need session features, so not the transaction pooler |

With the pooler, the user name carries the project reference after a dot. Both strings must require TLS (section 2, "TLS to the database").

### 4.5 Run the migrations (staging first)

1. On the owner's machine, set `MIGRATION_DATABASE_URL` to the **staging** migrator string. Never to production at this stage.
2. `npm run db:migrate` (this is `prisma migrate deploy`). Never run `prisma migrate dev`, `db push`, or `migrate reset` against a hosted database.
3. Check the result in the SQL editor. Every table should have row-level security on, and the platform roles should hold nothing:

```sql
SELECT c.relname, c.relrowsecurity
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind = 'r';          -- relrowsecurity must be true for every row

SELECT grantee, table_name, privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public' AND grantee IN ('anon','authenticated','service_role');   -- expect no rows
```

4. Create the environment fingerprint (ADR-034, once built) with the bootstrap step, so staging cannot be mistaken for production.

### 4.6 Backups

Supabase documents daily backups and an optional Point-in-Time Recovery add-on for shorter recovery points. Check what the chosen plan includes. Before launch: write down the recovery point and recovery time the owner accepts, take a manual `pg_dump` before every production migration, and **practice a restore into a throwaway project**. A backup that has never been restored is a hope, not a backup.

### 4.7 Storage (Phase 2, D-14)

Nothing to configure yet. The design for later: a private bucket for originals and private files, a public bucket for processed variants only, no storage policies granting anything to `anon` or `authenticated`, uploads authorized by the server and verified and re-encoded before they are visible (security plan section 9), short-lived signed URLs, and storage credentials that exist only on the server. The exact Supabase Storage mechanics are verified at Phase 2.

### 4.8 Access control

Only the owner has dashboard access, with two-factor on. The `postgres` password and the two role passwords are in a password manager, not in chat, tickets, or files. The Supabase `service_role` key is never created into the app, and no key is ever placed in a browser-visible variable.

## 5. Vercel (owner's Part 27)

1. **Create an account** at vercel.com (signing in with GitHub is fine) and enable two-factor authentication. Choose the plan (D-37). Vercel's free Hobby plan has limits (for example, cron once a day and 1 hour of runtime logs), and its terms define permitted use. For a commercial marketplace, read Vercel's current Terms of Service before choosing. I could not confirm the exact wording from the documentation pages read.
2. **Connect GitHub.** Install the Vercel GitHub app and give it access only to the `FurMarket` repository.
3. **Before importing, install the guard against an accidental public deployment.** Vercel's documentation says that, by default, commits to the production branch (usually `main`) are promoted to Production automatically. Add a `vercel.json` with this (documented) setting, and keep it until the owner approves launch:

```json
{ "git": { "deploymentEnabled": { "main": false } } }
```

   Also check the project's Git settings for the **Production Branch** and consider pointing it at a branch such as `production` that does not exist until launch. (Not added to the repository yet; it is the first change in step D2.)
4. **Import the repository** (New Project, then Import Git Repository, then FurMarket).
5. **Build settings.** Framework Next.js. Install command `npm ci`. Build command `npm run build && npm run check:build-routes`. Node.js version 24.x. Leave the output directory at its default.
6. **Environment variables.** Add the table in section 3 for the Preview scope (staging) first. Mark secrets as Sensitive. Never add `MIGRATION_DATABASE_URL` or `ENABLE_COMPONENT_GALLERY`.
7. **Connect the database.** Use the staging runtime connection string from section 4.4.
8. **Storage.** Not needed until Phase 2.
9. **Migrations are not part of the Vercel build.** Run them yourself against staging first (section 4.5 and section 8).
10. **Deploy a preview.** Push a branch or open a pull request. Confirm Vercel's Deployment Protection (Vercel Authentication) is on for previews, so a preview URL is private, before sharing it.
11. **Test the deployed app** using the list in section 12, then: `/api/health/live` and `/api/health/ready` answer; response headers include the CSP with a fresh nonce and HSTS; register, read the email in the SMTP sandbox, confirm, sign in, sign out; theme switch; 404 and error pages; keyboard and phone checks.
12. **Read the logs.** Vercel dashboard, the deployment, Runtime Logs. FurMarket logs structured JSON with secrets redacted and a request id. Retention is short on the free plan, so configure a log drain or external log service before launch.
13. **Production (only on the owner's approval).** Create the production Supabase project and run migrations against it first, set the Production-scope variables, remove the `vercel.json` guard or create the production branch, deploy, run the smoke test, then assign the domain (section 6).

### 5.1 Troubleshooting

| Symptom | Likely cause | What to do |
| --- | --- | --- |
| Build fails with "Invalid environment configuration" | A required variable is missing in that scope | Read the message, which names the variable. Production also needs https, `TRUSTED_PROXY_HEADER`, and a real mail transport |
| Build fails in `prisma generate` | Install step skipped or the wrong Node version | Install command `npm ci`; Node 24.x |
| "connect ENETUNREACH" to the database | The direct connection is IPv6-only | Use the pooler host (IPv4), or the IPv4 add-on |
| "password authentication failed" | The pooler user name needs `.<project-ref>` | Use `furmarket_app.<project-ref>` |
| Errors about prepared statements | The transaction pooler and the driver disagree | Section 12, item 1: switch to session mode and lower `DATABASE_POOL_MAX` |
| "too many connections" | Pool size times instances exceeds the limit | Lower `DATABASE_POOL_MAX`; use the pooler |
| Certificate errors to Supabase | The database's certificate authority is not trusted by Node | Configure the root certificate (section 2). Never disable verification |
| Confirmation links point to the wrong host | `APP_URL` is wrong for that environment | Fix the variable and redeploy |
| "Invalid Server Actions request" | The origin and host differ (a proxy, or the wrong domain) | `APP_URL` equals the canonical domain; no extra proxy in front |
| Everyone is rate-limited together | `TRUSTED_PROXY_HEADER` unset or wrong | Set it to `x-forwarded-for` and test with a forged header |
| A preview asks for a Vercel login | Deployment Protection is on | Expected; use a shareable link or sign in |
| Emails never arrive | No SMTP transport exists yet | D-16 |

## 6. Custom domain (owner's Part 28)

The owner buys and approves the domain; the assistant never does. Domain-name choice and registration are outside the code.

1. **Registrar.** Any accredited registrar (Vercel also sells domains). Turn on registrar two-factor, domain lock, auto-renew, and privacy protection for contact details.
2. **Add the domain in Vercel** (the project's Settings, then Domains). Vercel shows the exact records for the bare domain and for `www`. They can be specific to the project, so use the values Vercel displays, not values from a guide.
3. **DNS.** Either keep DNS at the registrar and add the records Vercel shows (an A record for the bare domain, a CNAME for `www`; a bare domain cannot use a CNAME), or point the nameservers at Vercel.
4. **Domain verification.** Vercel checks the records, and may ask for a TXT record if the domain was used elsewhere.
5. **HTTPS.** The certificate is issued automatically once DNS resolves. Confirm the padlock on both names. FurMarket already sends `Strict-Transport-Security: max-age=63072000; includeSubDomains`. Do not add `preload` until the domain and every subdomain are stable.
6. **Redirects.** Choose one canonical name (bare or `www`), redirect the other to it in Vercel's Domains page, and set `APP_URL` to the canonical origin.
7. **Mail.** Add the SMTP provider's SPF, DKIM, and DMARC records so account email is not marked as spam. `MAIL_FROM` uses the domain.
8. **Test the final domain.** `nslookup` both names, `curl -I https://...` for both (expect one redirect), sign up and open the confirmation link, check the session cookie is `Secure`, and re-run the section 12 checks.
9. **Staging address.** Give staging its own subdomain (for example `staging.`) so sign-up and email links work on a stable origin. The site-wide `noindex` stays on until launch (roadmap Phase 7).

## 7. Staging (owner's Part 29)

**What it is.** A complete copy of the setup for testing, with its own Supabase project, its own secrets, its own mail sandbox, and only invented data. It is where every change proves itself before the public sees it.

| | Staging | Production |
| --- | --- | --- |
| Supabase project | `furmarket-staging` | `furmarket-production` |
| Vercel scope | Preview (staging address) | Production |
| Secrets | Own `AUTH_SECRET` and other values | Different values |
| Mail | Sandbox, never real recipients | Real provider |
| Data | Synthetic test accounts only | Real people |
| Access | Behind Deployment Protection | Public |
| Search engines | `noindex` always | `noindex` removed at launch only |

How it supports each testing need in Part 29: preview deployments per branch; test accounts (a labelled set: adult, minor, unknown-age, moderator, admin) created by a seed script that **refuses to run unless `APP_ENV=staging`**; commission, age-restriction, and moderation workflows exercised with those accounts (the age scenario suite doubles as a smoke test); file-upload testing in a separate staging bucket from Phase 2; phone testing on real devices through the staging address.

**It cannot touch production.** Separate projects and secrets; a startup check that compares `APP_ENV` with the database's own fingerprint and refuses to start on a mismatch (ADR-034); Preview-scope variables never contain production values. Production data is **never** copied to staging.

## 8. Future deployments (owner's Part 30)

**The routine**

1. Develop locally on a branch.
2. Test: `npm run check`, plus `npm run test:e2e` when behavior changed.
3. Commit with a clear message.
4. Push the branch and open a pull request. GitHub Actions runs lint, typecheck, unit tests, build, end-to-end tests, and the dependency audit.
5. Deploy to staging (the Preview deployment). If there are database changes, run the migration against staging first.
6. Review staging yourself: the changed flow, the smoke test, the phone view.
7. Confirm the automated tests are green.
8. **Approve the release.** The owner decides. Nothing reaches production automatically.
9. Deploy: back up the production database, run the migration against production, then promote the deployment.
10. Monitor: runtime logs, error rate, the health endpoint, a sign-in smoke test, the Supabase dashboard.
11. If it goes wrong, roll back the application (below).

**Database changes, safely.**

- Migrations are forward-only and reviewed. Use `prisma migrate deploy`, never `db push` or `reset`.
- **Expand, then contract.** First add the new thing alongside the old, release code that works with both, and only in a later release remove the old thing. That is why the previous version of the app keeps working for one release.
- Never combine "code stops using a column" and "drop the column" in one release.
- Test every migration on staging with realistic data first. Take a backup before production.
- Every migration that creates tables ends with `SELECT furmarket_secure_public_tables();`.

**Rolling back.** Vercel's Instant Rollback re-assigns the domain to an earlier deployment without rebuilding. **It does not touch the database.**

| Rolls back with the app | Does not |
| --- | --- |
| Application code and its settings | Rows written by the new version |
| Which deployment serves the domain | Schema changes (new or dropped columns and tables) |
| | Emails already sent |

So: keep the schema compatible with the previous app version for one release, fix a bad migration with a **forward** migration where possible, and restore from backup only for data loss. Decide the recovery plan before running the migration, not after.

## 9. Email and scheduled work (blockers and design)

- **SMTP (D-16):** choose a provider before the first deployed environment. Use a sandbox for staging. Plan for bounces and complaints (Phase 7).
- **Durable outbox (ADR-035):** a mail row is written in the same transaction as the event, and a scheduled job sends it with retries. This replaces relying on `after()`.
- **Scheduled jobs the project will need:** age-up (daily), removal of unconfirmed accounts (the exported `pruneStaleUnverifiedAccounts`), the mail outbox (frequent), orphaned-upload cleanup (Phase 2), and retention purges. Endpoints are protected by a secret. Vercel's free plan allows cron once a day and Pro once a minute, so the mail outbox needs a paid plan or another scheduler (D-37).

## 10. Uploads and storage

No upload feature exists. Phase 2 builds the pipeline and decides the provider (D-14). Until then there is nothing to host, and nothing depends on temporary local storage.

## 11. Deployment readiness audit (owner's Part 24), 2026-12-15

| # | Task | Result today | Evidence and what remains |
| --- | --- | --- | --- |
| 1 | List all required environment variables | **Done** | Section 3, the README table, and `.env.example` (a test keeps it in sync with the code). More are proposed: `APP_ENV`, `IDENTIFIER_HMAC_KEY`, `CRON_SECRET`, SMTP settings, a database CA setting |
| 2 | Keep credentials and sensitive files out of Git | **Done, tested** | Hardened `.gitignore` (70 path checks), a secret scan of all 174 files, and an independent fresh clone of GitHub showing only `.env.example` |
| 3 | Configure production settings | **Partial** | `src/config/env.ts` already refuses production without https, a trusted proxy header, and a real mail transport. Still missing: SMTP, `APP_ENV`, the database certificate, and the Vercel settings |
| 4 | Verify database connectivity | **Not done on Supabase** | Only local and CI PostgreSQL so far. Step D2 |
| 5 | Prepare migrations | **Done for PostgreSQL locally** | Two migrations pass on real PostgreSQL in CI and locally. Not run on Supabase. The bootstrap SQL in section 4.3 is a draft |
| 6 | Verify authentication and authorization | **Done locally and in CI** | 301 unit, 55 integration, and 70 end-to-end tests pass, and the CI run on Linux passed. Not yet exercised on a deployed host |
| 7 | Uploads use persistent cloud storage | **Not applicable yet** | No upload exists. Decided at Phase 2 (D-14) |
| 8 | Uploads do not depend on temporary local storage | **Not applicable yet** | The only local-file feature is the dev mailer, which production refuses |
| 9 | Review security vulnerabilities | **Partial** | `npm audit` shows 0 vulnerabilities (one override, ADR-025); a written security review of M1.1 exists. The deep Phase 7 review is pending |
| 10 | Run production build checks | **Done** | Fresh-clone build locally and in CI, and `check:build-routes` proves no dev-only routes |
| 11 | Run relevant automated tests | **Done** | As item 6 |
| 12 | Identify deployment blockers | **Done** | See the list below |
| 13 | Review application logging | **Partial** | Structured, redacting logger. Better Auth's own warnings bypass it (R15, open). Hosted log retention is short |
| 14 | Review error handling | **Done locally** | Error, not-found, and global-error pages; a uniform action error taxonomy |
| 15 | Review database backup requirements | **Not done** | Plan in section 4.6; nothing configured and no restore drill yet |
| 16 | Review account recovery | **Not built** | Password reset is in M1.3 |
| 17 | Review file upload security | **Not applicable yet** | Specified in security plan section 9 |
| 18 | Review moderation readiness | **Not started** | Milestone S3 |
| 19 | Review age-restriction enforcement | **Not started** | Milestones S1 and S2. Today there is only a self-reported age group and safer profile defaults |
| 20 | Document unresolved risks | **Done** | [Roadmap section 8](./ROADMAP.md) (R10 to R22) and the legal flags in security plan section 11 |

**Deployment blockers**

1. **No real mail transport** (D-16). Production refuses to start without one.
2. **Account recovery missing** (no password reset, M1.3).
3. **Age safety not built** (S1 to S3), and no moderation, reporting, suspension, or appeals.
4. **Legal review not done:** the 13+ policy and parental-consent wording, the Terms and Privacy drafts, the age-screen flow, the child-safety reporting procedure, and the notice-and-removal duties (security plan section 11).
5. **Hosting behavior unverified** (section 12), and no staging environment.
6. **Open owner decisions:** D-22 (license), D-39 (public repository), D-36 and D-37 (environments and plans).

## 12. To prove on a real staging project before relying on this guide

| # | Check | Passes when |
| --- | --- | --- |
| 1 | The app works through the Supabase transaction pooler with the `pg` driver | Register, confirm, sign in, the readiness endpoint, and the rate limiter all work with no prepared-statement errors. If not, switch to session mode and record why |
| 2 | TLS to the database verifies the certificate | A connection succeeds with verification on. If a root certificate is needed, add the environment variable and ADR |
| 3 | The `postgres` role can create the `BYPASSRLS` app role, and `anon` and `authenticated` have no `CREATE` on `public` | The statements in section 4.3 run and the check returns false |
| 4 | Work started with `after()` finishes after the response | A delayed test send arrives. Expect it might not, which is why ADR-035 exists |
| 5 | The Argon2 native module loads on Vercel's runtime and the 250 ms registration floor holds | Sign-up works and timing is re-measured |
| 6 | The client IP header is trustworthy | A request with a forged `X-Forwarded-For` does not change the rate-limit bucket that is used |
| 7 | The Data API is off | The project's REST address answers with an error, and with the anon key it exposes no table |
| 8 | CSP nonce, HSTS, and the other security headers arrive from Vercel | The header tests pass against the deployed URL |
| 9 | The session cookie has the `__Secure-` prefix and `Secure` | Checked in the browser |
| 10 | The stale-account cleanup and rate-limit pruning work under the pooler | Integration checks against staging |
| 11 | Connection counts stay within limits under light load | Pool size times instances is below the pooler's limit |
| 12 | Logs are readable and carry request ids | Checked in Runtime Logs |
| 13 | Vercel region and Supabase region are close | Latency is acceptable |
| 14 | Deployment Protection works on previews | A logged-out visitor is blocked from a preview |
| 15 | The build uses Node 24.x and the production route guard runs | Build log shows both |

## 13. Sources read (2026-12-15)

- Supabase: [Connect to your database](https://supabase.com/docs/guides/database/connecting-to-postgres), [Connect to Postgres with Prisma](https://supabase.com/docs/guides/database/prisma), [Securing your API](https://supabase.com/docs/guides/api/securing-your-api), [Managing environments](https://supabase.com/docs/guides/deployment/managing-environments), [Production checklist](https://supabase.com/docs/guides/deployment/going-into-prod), and the [April 2026 Data API default change](https://supabase.com/changelog/45329-breaking-change-tables-not-exposed-to-data-and-graphql-api-automatically).
- Vercel: [Request headers](https://vercel.com/docs/headers/request-headers), [Git configuration](https://vercel.com/docs/project-configuration/git-configuration), [Promoting deployments](https://vercel.com/docs/deployments/promoting-a-deployment), [Setting up a custom domain](https://vercel.com/docs/domains/set-up-custom-domain), [Hobby plan](https://vercel.com/docs/plans/hobby), [Cron jobs usage and pricing](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing).
- Next.js (version-matched, in `node_modules/next/dist/docs/`): `after`, `maxDuration`, and Background Jobs.
