# FurMarket — Security and Moderation Plan

**Status:** Plan approved by the owner on 2026-12-15 · **Last updated:** 2026-12-15 · **Target standard:** OWASP ASVS (current version) Level 2, plus the OWASP Top 10 (current edition) as a review lens

Companion documents: [Architecture](./ARCHITECTURE.md) · [Database design](./DATABASE_DESIGN.md) · [Roadmap](./ROADMAP.md) · [Decisions](./DECISIONS.md)

Section 11 lists legal topics for professional review. Nothing here is legal advice.

**Section 13 and threats T21 to T29 are a proposal** written on 2026-12-15 for the owner's age-safety and enforcement requirements. They are not built and not yet approved. See the [age safety plan](./AGE_SAFETY.md).

## 1. Security objectives

- **Confidentiality.** Private proposals, messages, private files, and account data are visible only to authorized parties.
- **Integrity.** Agreements and moderation history cannot be altered after the fact. State changes happen only through validated transitions.
- **Availability.** Abuse is bounded by rate limits, quotas, and input caps.
- **Privacy by default.** Minimal data collected; no personal information on public profiles.
- **Accountability.** Every privileged action is attributable and audit-logged.

## 2. Assets and trust boundaries

| Asset | Why it matters |
| --- | --- |
| Credentials, sessions, two-factor secrets | Account takeover |
| Private proposals (price, terms, questions) | Competitive and commercial confidentiality; the spec forbids competitors seeing them |
| Messages | Private communication |
| Private files (request attachments, deliverables) | Client and creator work product |
| Commission agreements | Dispute evidence |
| Email addresses and any account PII | Privacy and spam targeting |
| Moderation records, reports, reporter identity | Reporter safety and due process |
| Audit logs | Accountability |
| Secrets (database, storage, mail, auth) | Full compromise |

Trust boundaries: browser to app; app to database; app to object storage; browser to object storage (presigned URLs only); app to mail provider; staff to admin area. Everything crossing a boundary is validated, and every boundary has an owner in the [architecture](./ARCHITECTURE.md).

## 3. Threat model

| # | Threat | Controls | Verified by |
| --- | --- | --- | --- |
| T1 | Broken access control and IDOR: reading others' proposals, messages, files; guessing ids | Ownership-scoped queries, pure policies, 404 over 403, UUIDv7 ids, server-side checks on every action and route | Authorization matrix, ID-guessing tests, registry coverage test |
| T2 | Privilege escalation: user to creator to staff, mass assignment of `role` | `role` accepted by no input schema; strict Zod schemas reject unknown keys; role changes only through the audited admin service; Better Auth admin endpoints not reachable from the public route (section 6) | Mass-assignment tests; reachability test of `/api/auth/admin/*` |
| T3 | Account takeover: credential stuffing, reset abuse, session theft | Breached-password check, per-account and per-IP limits, uniform responses, single-use short-lived tokens, session revocation on password change, `HttpOnly` `Secure` `SameSite` cookies, staff two-factor, new-sign-in emails | Auth E2E and integration tests |
| T4 | Malicious upload: polyglot files, wrong MIME, decompression bombs, SVG script, metadata leaks, path tricks | Pipeline in section 9; server-generated keys; separate media origin with a locked-down CSP | Fixture suite (section 9) |
| T5 | XSS and HTML injection through user text, links, filenames | No HTML stored; React escaping; nonce-based CSP; `https`-only link allowlist; lint ban on `dangerouslySetInnerHTML`; `rel="noopener noreferrer nofollow ugc"` on user links | Unit tests on link validator; CSP header tests; E2E injection strings |
| T6 | CSRF | `SameSite=Lax`; Server Actions' built-in origin check; explicit `Origin` verification in mutating route handlers; no state change on GET | E2E with forged origin (built: replays a real submission with a foreign and a `null` Origin) |
| T7 | SSRF | The MVP never fetches user-supplied URLs server-side (no link previews, no remote image import) | Code review gate; lint rule on outbound fetch helpers |
| T8 | Injection (SQL, search syntax) | Prisma parameterization; only tagged-template `$queryRaw`; `$queryRawUnsafe` banned by lint; `websearch_to_tsquery` for search input | Lint; injection strings in search integration tests |
| T9 | Race conditions: double accept, withdraw versus accept, slot overbooking | Row locks, unique and partial unique indexes, interactive transactions | Concurrency tests |
| T10 | Enumeration and scraping of users and emails | Uniform auth responses; public DTOs contain only public fields; page-size caps; rate limits | Response-diff tests; DTO snapshot tests |
| T11 | Spam and harassment | Verified email before posting; new-account throttles; blocks; reports; restrictions; link limits | Rate-limit and block tests |
| T12 | Abuse of staff power | Two-factor, mandatory reasons, append-only audit log, no self-moderation, least privilege, private content only via report context | Audit and staff-boundary tests |
| T13 | Supply chain compromise | Lockfile, `npm ci`, `npm audit` in CI, dependency update bot, review of install scripts, pinned Prisma 7 | CI gates |
| T14 | Secret exposure | Typed env validation, `.gitignore` blocks `.env*`, secret scanning in CI, no secrets in `NEXT_PUBLIC_*`, log redaction | Env and bundle tests; gitleaks |
| T15 | Clickjacking, MIME sniffing, mixed content | `frame-ancestors 'none'`, `nosniff`, HSTS, strict CSP | Header tests |
| T16 | Denial of service by volume | Body-size limits, page-size and query-length caps, per-user quotas, pixel and frame caps, timeouts | Limit tests |
| T17 | Information leakage through errors and logs | Error taxonomy with generic client messages; log redaction; no message bodies or proposal contents in logs | Redaction unit tests |
| T18 | Open redirect through callback URLs | Only relative, same-origin paths accepted; `trustedOrigins` allowlist | Redirect tests |
| T19 | Unauthorized storage access | Authorization before signing; signed URLs of 5 minutes or less; random keys; no bucket listing; private and public areas separated | Storage policy and signing tests |
| T20 | Database exposed through the hosting platform's own API (Supabase Data API reaching Prisma-created tables with the public `anon` key) | Data API disabled; deny-all row-level security on every table; revoked grants for `anon`, `authenticated`, `service_role`; no Supabase client or service keys used or shipped; dedicated application role (ADR-017, ADR-020) | Integration test that every table has RLS enabled and no Data API role holds a grant; bundle test for Supabase keys |
| T21 | **(Proposed)** Age classification tampering: editing one's own group through a form, an API call, or mass assignment, or a code path changing it silently | Only the age-safety module writes it; no input schema accepts it; a database trigger requires an `age_status_events` row for every change; a CHECK refuses adult-only flags on non-adult rows | Mass-assignment and API tests (age scenario 13); trigger and CHECK tests |
| T22 | **(Proposed)** Bypassing age rules through a direct request, a forgotten query, a cached page, or by switching between creator and client | Viewer-scoped repositories (omitting the viewer fails to compile), an `age` declaration on contact and commission actions enforced by the registry test, rules evaluated per person and not per role, nothing viewer-specific in shared caches | The age scenario suite against every registered surface (scenarios 1 to 14 and 24) |
| T23 | **(Proposed)** Leaking age data or private preferences through error differences, counts and facets, autocomplete, response timing, or public objects | One neutral message, one shared filter for lists, counts, facets, and suggestions, public objects carry only the label, birth month and year are selected only inside the age module | Response-diff and public-object snapshot tests |
| T24 | **(Proposed)** Age misrepresentation in either direction, including an adult posing as a minor to reach minors | First contact is always structured, corrections go to review, reports, and the investigation workflow in section 13 | Age scenarios 15 to 20 |
| T25 | **(Proposed)** Abuse of age reports: false reports, report spam, harassment campaigns, exposing the reporter | Per-reporter and per-target limits, de-duplication, confidential reporter identity, dismissal-ratio tracking, consequences for abusing the feature (section 13.3) | Report-abuse tests |
| T26 | **(Proposed)** Insider abuse of investigation powers: reading private messages, leaking evidence, altering records | Role permissions, mandatory reason and case reference, two-factor, append-only audit, no self-moderation, immutable evidence, logged access (section 13.4 and 13.5) | Staff-boundary tests (age scenario 22) |
| T27 | **(Proposed)** Ban evasion by a terminated person | Blocked identifiers (keyed hash of the normalized email), existing per-address and per-IP limits, staff review of suspected duplicates, no device fingerprinting in the MVP (section 13.7) | Age scenario 23 |
| T28 | **(Proposed)** Mixing environments: staging connected to the production database, or test data reaching production | Separate Supabase projects, an environment fingerprint checked at startup, separate secrets and mail sandbox (ADR-034, [deployment guide](./DEPLOYMENT.md)) | Startup-guard test |
| T29 | **(Proposed)** Losing mail that must arrive (verification, security notices, moderation notices) because work started with `after()` is best-effort | A durable email outbox drained by a scheduled job (ADR-035) | Outbox tests |

## 4. Coverage of the spec's security requirements (section 13)

| Requirement | Where it is addressed | Phase |
| --- | --- | --- |
| Secure authentication | Better Auth, verified email, breached-password check, rate limits, staff two-factor (sections 6 and 8) | 1 and 6 |
| Server-side authorization | Wrappers, policies, scoped queries, boundaries (architecture 7.2) | 1 onward |
| Input validation | Zod on every boundary plus database CHECK constraints | 1 onward |
| Rate limiting | Section 8 | 1 onward |
| Secure file uploads | Section 9 | 2 |
| CSRF protections | `SameSite=Lax`, origin checks (T6) | 1 |
| XSS prevention | T5, section 7 | 1 |
| Secure session handling | Section 6 | 1 |
| Database access controls | Two roles, grants, append-only tables, constraints, deny-all row-level security as a Data API shield (database 1 and 6) | 1 onward |
| Audit logging | `audit_logs` foundation in Phase 1; staff viewer in Phase 6 | 1 and 6 |
| Safe error handling | Error taxonomy (architecture 7.3) | 1 |
| Prevent unauthorized profile modification, private proposal access, message access, commission changes, upload abuse, privilege escalation | Section 5 tests | Each phase |
| Least privilege | Staff roles, database roles, scoped queries | 1 onward |
| Do not store sensitive payment details | No payment data exists in the MVP; future providers store tokens only | n/a |
| Authorization boundary tests | Section 5 | Each phase |

## 5. Authorization boundary tests

**Actors under test:** anonymous, other user (verified client), other creator, resource owner, resource party or participant, restricted user, moderator, admin.

**Mechanism.** Table-driven integration tests against a real PostgreSQL database. Every protected action and route registers its `access` level and operation name with the wrappers (architecture 7.2). A **registry coverage test fails the build** if any registered operation has no matrix entry, so adding an endpoint without authorization tests is not possible.

**Expected outcomes for the highest-risk operations:**

| Operation | Anonymous | Other user or creator | Owner or party | Moderator | Admin |
| --- | --- | --- | --- | --- | --- |
| Edit a profile | Deny | Deny | Allow | Deny (uses moderation actions) | Deny (uses admin tools) |
| Set `role` through any mutation | Deny | Deny | Deny | Deny | Only via the audited admin service |
| View a proposal | Deny | Deny (a creator sees only their own) | Allow: request owner or proposal author | Only through an audited report review | Only through an audited report review |
| List proposals on a request | Deny | Deny | Request owner only | Audited review only | Audited review only |
| Accept or decline a proposal | Deny | Deny | Request owner only, valid state only | Deny | Deny |
| Read a conversation or messages | Deny | Deny | Participants only | Audited report review only | Audited report review only |
| Change commission status | Deny | Deny | Parties, legal transitions only | Dispute resolution only | Dispute resolution only |
| Download private media | Deny | Deny | Allowed per the parent entity's policy | Audited review only | Audited review only |
| Edit or publish a listing | Deny | Deny | Owner | Hide through moderation only | Hide through moderation only |
| Open the admin area | Deny | Deny | n/a | Allow with two-factor | Allow with two-factor |
| Impersonate a user | Not available | Not available | Not available | Not available | Not available in the MVP |

**Additional negative test classes:**

- **IDOR.** Guessing the id of another user's resource returns not-found, never forbidden, and never data.
- **Mass assignment.** Extra fields (`role`, `status`, `ownerId`, `moderationState`) in any payload are rejected.
- **Illegal transitions.** Every disallowed commission, proposal, request, and listing state change is rejected, including from stale state.
- **Restricted accounts.** Each restriction kind blocks exactly the actions it names.
- **Blocked users.** A blocked user cannot message, inquire, or propose to the blocker.
- **Withdrawn or declined proposals** cannot be accepted.
- **Cross-tenant media.** Signing a URL for an asset the actor cannot access fails.

## 6. Authentication and session hardening

- Cookies: `HttpOnly`, `Secure` in every deployed environment, `SameSite=Lax`, secure-prefix cookie names. Initial lifetime 7 days with 1-day sliding refresh; fresh-session window 10 minutes for sensitive actions; no cookie cache initially so revocation is immediate.
- Verification links are signed, stateless tokens valid 24 hours. Replaying one is harmless: it can only mark that same address verified. Whoever registered an address knows the password they chose for it, so a correct password proves nothing about the inbox. Sign-in therefore resends a link, but one shared cap of 5 per address per hour applies to every confirmation email however it is requested (sign-up or sign-in), so neither path can be used to flood a stranger. The email never repeats anything the registrant typed. Reset links (M1.3) are valid 1 hour and single-use; resetting a password revokes all other sessions. Both are asserted by tests when built.
- Password: 10 to 128 characters, no composition rules, checked against breached passwords (M1.3). Hashed with Argon2id (ADR-022).
- Login throttling uses fixed-window limits per email and IP pair and per IP (section 8). Accounts are never locked outright by failed attempts (that would be a denial-of-service lever). A distributed attacker who rotates addresses is limited only by the per-IP cap, so a CAPTCHA or edge WAF rule is the Phase 7 answer; this limitation is accepted for now.
- Email notices on new sign-in, password change, email change, and two-factor changes.
- Staff accounts must enroll TOTP two-factor before `/admin` is reachable (Phase 6). Backup codes are generated once and stored hashed.
- Redirect and callback URLs accept only relative same-origin paths; `trustedOrigins` is an explicit allowlist. Better Auth skips callback validation when `NODE_ENV` is `test`, so `disableOriginCheck: false` is set explicitly, and the end-to-end suite checks against the production build that a confirmation link with an off-site `callbackURL` never redirects there. The sign-in `next` parameter goes through `safeReturnPath` (relative paths only).
- Cross-site form posts: Server Actions compare the `Origin` header with the host and reject a mismatch. Next.js 16.5 treats `Origin: null` (sandboxed frames, which can still send cookies) as a mismatch too; only a request with no `Origin` at all is let through, which a browser does not send for a cross-site POST and which a hand-built request cannot pair with a victim's cookie. The end-to-end suite replays a real submission with a foreign and a `null` Origin and expects refusal, so an upgrade that weakens this fails a test.
- `BETTER_AUTH_SECRET` is at least 32 random bytes from the platform secret store, with a documented rotation procedure.
- **Plugin endpoint exposure.** Better Auth's catch-all route would expose every endpoint of every plugin. Instead, Better Auth's admin plugin is not installed, and the public route (`src/app/api/auth/[...all]/route.ts`) forwards exactly one path, `GET /api/auth/verify-email`, and answers 404 for everything else; other methods are not exported (ADR-023). Tested at the HTTP level in both the integration and end-to-end suites (`/get-session`, `/sign-in/email`, `/sign-up/email`, `/admin/*`, and others).
- The auth rate limiter and our own limiter read the client address only from `TRUSTED_PROXY_HEADER`. When it is unset, every client shares the address "unknown" (fail-safe: limits become stricter, never weaker). The deployment must set it to a header its platform controls; a client can forge any other.

## 7. HTTP security headers and CSP

Implemented and tested in M1.0. Static headers are set in `next.config.ts`; the Content-Security-Policy carries a per-request nonce, so `src/proxy.ts` sets it.

| Header | Value |
| --- | --- |
| `Content-Security-Policy` | Production: `default-src 'self'; script-src 'self' 'nonce-<per-request>' 'strict-dynamic'; style-src 'self' 'nonce-<per-request>'; img-src 'self' blob: data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests`. Development adds `'unsafe-eval'` to scripts and `'unsafe-inline'` to styles and omits `upgrade-insecure-requests`, as the Next.js guide requires. Media and storage origins are added to `img-src` and `connect-src` in Phase 2 |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains` (add `preload` only after confirming every subdomain is HTTPS) |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), payment=()` |
| `Cross-Origin-Opener-Policy` | `same-origin` |
| `X-Frame-Options` | `DENY` (legacy backstop for `frame-ancestors`) |

Notes:

- Nonce-based CSP makes every page render per request. Decision (ADR-021): nonces everywhere, all pages dynamic, Cache Components not enabled. Revisit with the experimental SRI hash-based CSP in the Phase 7 performance review. If inline `style` attributes ever cause violations (for example from a UI library), the fix is a documented, narrow `style-src-attr` allowance, never `'unsafe-inline'` for scripts.
- **Media origin** (separate, cookie-less): `Content-Security-Policy: default-src 'none'; sandbox`, `X-Content-Type-Options: nosniff`, and `Cross-Origin-Resource-Policy: cross-origin` so images embed while direct navigation to an uploaded file cannot execute anything.
- Header assertions, a "no CSP violations" check, and a canary proving an inline handler without a nonce is actually blocked are part of the E2E smoke suite.

## 8. Rate limit policy (initial values, tune with real data)

| Action | Key | Limit |
| --- | --- | --- |
| Sign in | Email and IP pair; IP | 5 per 15 minutes per pair; 30 per 15 minutes per IP (fixed windows, built in M1.1) |
| Sign up | IP; email | 5 per hour per IP; 3 per hour per email, so sign-up cannot flood someone's inbox (built in M1.1). Honeypot and CAPTCHA only if abused |
| Resend verification email | Address | 5 per hour per address, shared by sign-up and sign-in, over and above the limits above (built in M1.1; the email is silently skipped past the cap) |
| Password reset request | Account; IP | 3 per hour; 10 per hour |
| Change password or email | User | 5 per hour (fresh session required) |
| Upload intents | User | 60 per hour plus a daily byte quota; halved for new accounts |
| Create request | User | 10 per day |
| Submit proposal | Creator | 20 per day; one active proposal per request |
| Listing inquiry | User | 10 per day |
| Send message | User | 30 per 5 minutes; 5 new conversations per day for accounts younger than 7 days |
| File a report | User | 20 per day |
| Search and public reads | IP | 120 per minute; page size at most 50 |

Route handlers respond with HTTP 429 and `Retry-After`. Server Actions cannot set a status, so they return a `RATE_LIMITED` result with a plain message and the wait time, which the form shows. The client IP is read only from the configured trusted proxy header.

## 9. Upload security specification

**Pipeline** (architecture section 8): intent, direct upload to quarantine, finalize, verify, re-encode, publish derivatives, clean up.

**Verification at finalize:**

1. The asset must exist, belong to the caller, and be `PENDING_UPLOAD`. Otherwise respond not-found.
2. `HEAD` the object. Reject and delete if the size is zero or exceeds the limit or differs from the declared size.
3. Sniff the real type from magic bytes (`file-type`). It must be an allowed type and must match the declared type and extension, otherwise reject.
4. Read dimensions from the header and reject over the pixel cap **before** decoding. Cap animation frames and total duration.
5. Decode and re-encode with `sharp` (orientation applied, all metadata stripped). A decode failure rejects the asset.
6. Write derivatives to the public or private area depending on purpose; store `sha256`, dimensions, verified `mime_type`.
7. Delete the quarantine object. A later PUT to the same URL only creates an orphan that the lifecycle rule purges.

Presigned PUT URLs expire in 5 minutes or less and are scoped to one server-generated key. Filenames are discarded.

**Required fixtures** (integration tests, all must be rejected unless noted):

- Valid JPEG, PNG, WebP, static GIF, animated GIF (accepted; metadata absent from the output)
- PNG bytes sent with a `.jpg` extension or `image/jpeg` type; JPEG with a `.png` extension
- HTML or JavaScript polyglot disguised as an image
- SVG containing script; PDF; ZIP; executable renamed to `.png`
- Truncated and corrupt images; zero-byte file
- Decompression bomb (extreme pixel dimensions in a small file)
- Animated GIF over the frame cap; file over the size limit
- Image with GPS EXIF (accepted; output has no EXIF)
- Filenames with `../`, null bytes, and bidirectional-control characters (name ignored)
- Finalizing another user's asset, finalizing twice, finalizing without uploading

**Private file access:** authorization runs before each signing; signed GET URLs live 5 minutes or less; URLs are never logged; removing a party from access stops new signatures immediately.

## 10. Community safety and moderation

### 10.1 Policy foundations

- **SFW-only for the MVP.** Sexual and fetish content is not allowed. Where "suggestive" begins is a policy decision for the owner (D-13). Adult content stays out until age assurance, moderation policy, legal requirements, and payment-provider restrictions are evaluated.
- **Prohibited in all cases:** content that sexualizes minors; exploitative or illegal content; sexual content depicting real people and deepfakes; harassment, hate, and threats; doxxing and publishing personal information; scams, fraud, and impersonation; stolen or traced work passed off as one's own; undisclosed AI-generated work presented as hand-made; malware and phishing links; spam.
- The owner drafts the Terms, Privacy Policy, Content Policy, and Copyright Policy with legal review. The app records acceptance per policy version (`policy_acceptances`).
- **Enforcement ladder:** warn, hide content, time-limited feature restriction, suspension, ban. Severe violations skip straight to suspension. Every action has a mandatory reason, an audit entry, and a notice to the affected user where safe.

### 10.2 Reporting

- Reportable: users, listings, portfolio artwork, requests, messages, and media assets.
- Reasons: spam, harassment, impersonation, copyright, scam or fraud, unsafe or illegal, NSFW policy violation, undisclosed AI, other.
- Reports capture an **evidence snapshot** so removal or deletion after reporting does not erase the evidence. The reporter's identity is never revealed to the reported party.
- Priority: `UNSAFE_OR_ILLEGAL` is highest and visible to admins only. Initial response targets (owner to confirm against staffing): highest priority within 24 hours, others within 72 hours.
- Abuse of the report feature is itself rate-limited and tracked.

### 10.3 Moderation queue and actions

- Queue views by status and priority; claim or assign; single-item and bulk actions (bulk for spam).
- Actions: warn; hide, remove, or restore content; restrict or reinstate an account; suspend; lock a conversation. Reversible actions are available to moderators; suspension, ban, role changes, and taxonomy management are admin-only.
- Content hiding sets `moderation_state`, which owners cannot change.
- Appeals (D-23): a minimal path in the MVP, reviewed by a different staff member than the one who acted.

### 10.4 Copyright complaints

A foundation for a notice-and-takedown process, pending legal review (D-17):

1. Public Copyright Complaints page and form: complainant contact details, identification of the work, location of the allegedly infringing content, good-faith statement, accuracy statement, signature.
2. Staff review; if valid, hide the content and notify the uploader with the complaint details.
3. The uploader may submit a counter-notice, which is forwarded to the complainant.
4. Content is restored after the applicable waiting period unless the complainant shows legal action.
5. Repeat-infringer tracking leads to suspension.

### 10.5 AI disclosure and rights affirmation

- Creators affirm they have the necessary rights when enabling their creator profile (`CREATOR_RIGHTS` policy acceptance) and again per portfolio item (`rights_affirmed_at`).
- Each portfolio item carries an AI usage value (`NONE`, `AI_ASSISTED`, `AI_GENERATED`) shown as a badge and available as a filter. Misrepresenting it is reportable (`AI_UNDISCLOSED`).

### 10.6 Spam prevention

Verified email required before posting; new-account throttles; link limits in early messages; honeypot on sign-up; optional CAPTCHA if abuse appears; duplicate-content detection on requests and proposals; report-driven restrictions.

### 10.7 Privacy of public profiles

Public fields only: display name, username, bio, chosen links, specialties, availability, public portfolio. No email, no legal name, no precise location field exists. Uploads have metadata stripped. A profile can be limited to signed-in viewers and can opt out of search-engine indexing. External links are `https`-only.

### 10.8 Staff safeguards

- Two-factor is mandatory for moderators and admins before `/admin` loads.
- Moderators have reversible tools. Admins add suspension, bans, roles, taxonomy, and statistics.
- Staff cannot act on their own content, accounts, or commissions.
- Access to messages and proposals is only through reported or disputed items, with a reason, and is audit-logged.
- The first administrator is created by a script run with database access. Role changes are audit-logged.
- Periodic access review and a documented break-glass procedure are part of Phase 7.

### 10.9 Minors on the platform (follows from the 13+ decision, D-03 and D-26)

> **Under revision.** This section describes what is built today. The [age safety plan](./AGE_SAFETY.md) (proposed 2026-12-15) replaces the two-value model with `MINOR`, `ADULT`, and `UNKNOWN`, a birth-month-and-year age screen, and labels. If the owner approves D-27 and D-30, the bullets "No date of birth is collected" and "Never public" below are superseded.

The owner chose a 13+ minimum age with self-attestation and parental-consent language. That is a product decision this plan implements, and it **raises the safety bar**: a marketplace that mixes teen and adult accounts needs deliberate safeguards. The defaults below are recommendations pending the owner's confirmation and legal review.

- **Sign-up.** Under-13 sign-up is refused. People choose either "I am 18 or older" or "I am 13 to 17 and a parent or guardian has agreed to the Terms and Privacy Policy for me". The choice is stored as `age_group` with `age_affirmed_at`. No date of birth is collected. Self-attestation cannot be verified, so the policy also relies on reports and moderation.
- **Never public.** Age group is never shown publicly and never included in public DTOs. Only the user and staff can see it.
- **Restrictive defaults for teen accounts.** Not indexed by search engines (and cannot be turned on), no precise location or contact fields, and profile visibility defaults to signed-in only until the user opts into a public profile (a teen creator who wants a public portfolio can).
- **No unsolicited adult-to-teen direct messages (Phase 6).** Direct conversations between an adult account and a teen account are allowed only inside a request, proposal, or commission context. Cold DMs are blocked. Teen accounts can limit who can message them further.
- **Off-platform contact.** Commission flows must not push users to move conversations to private channels, and reports about such behavior are prioritized.
- **Moderation.** Reports involving teen accounts get elevated priority. Staff training and an escalation path for child-safety concerns are required before launch (section 11).
- **Contracts.** The Terms must address agreements made by minors and the role of a parent or guardian. This is a legal drafting item (D-18).
- **Legal review.** Children's privacy and design rules vary by jurisdiction (COPPA, GDPR-K age of digital consent, UK Children's Code, EU DSA minor-protection duties). Counsel must review the 13+ decision, the sign-up wording, and these safeguards before launch.

## 11. Legal and compliance flags (for professional review)

| Topic | Why it matters | Decision |
| --- | --- | --- |
| Minimum age and children's privacy (COPPA, GDPR-K, UK Children's Code, DSA minor protection) | The owner chose 13+ (D-03), so teens will use the platform. Counsel must review the sign-up wording, parental-consent language, data handling, and the safeguards in section 10.9 | D-03, D-26 |
| Reporting obligations for child sexual exploitation material | Providers can have mandatory reporting duties: in the US, 18 U.S.C. § 2258A requires covered providers to report apparent violations to NCMEC's CyberTipline, and the REPORT Act of 2024 extended the preservation period for reported material to one year. Counsel must confirm how this applies and who files; a process must exist before launch | Before public launch; section 13.8 |
| DMCA designated agent registration (US safe harbor) | Needed for the copyright process to give safe-harbor protection | D-17 |
| Privacy laws (GDPR, UK GDPR, CCPA/CPRA) | Lawful basis, data export and deletion, retention, processor agreements. The MVP uses only strictly necessary cookies (session, theme); confirm with counsel that no consent banner is needed while that stays true | Before public launch |
| Online-safety regimes (EU DSA, UK Online Safety Act) | May impose notice-and-action, statements of reasons, and risk duties depending on audience and size | Before public launch |
| Terms of Service and marketplace role | State that the platform is not a party to commissions and does not process, hold, or protect payments | Before public launch |
| Payment-provider and adult-content restrictions | Must be evaluated before any payments or adult-content work | Long-term |
| Accessibility obligations (ADA, EN 301 549) | The WCAG 2.2 AA target supports compliance | Phase 7 |
| COPPA "actual knowledge" and age screening | COPPA covers a general-audience service once it has actual knowledge that a user is under 13, for example from a birth date entered at sign-up or from a message. The FTC says an age screen may be used if no personal information is collected before age and under-13 visitors are blocked. Counsel must review the two-step design ([age safety plan section 4](./AGE_SAFETY.md)) and the procedure for an existing account found to be under 13 | D-27, D-35; section 13.8 |
| Amended COPPA Rule (published 2025-04-22, effective 2025-06-23, most compliance due 2026-04-22) | Requires a written data retention policy, a written security program, and separate parental consent before non-integral disclosure of children's data to third parties. It matters if FurMarket ever holds under-13 data. The design uses no advertising trackers and no third-party sharing of account data | Before launch |
| Parental consent for 13 to 17 | COPPA's parental-consent rules cover children under 13, the age FurMarket refuses. State laws on minors' social-media accounts, age assurance, and age-appropriate design vary, change, and are litigated. Counsel decides which apply to FurMarket and whether the sign-up statement is enough. Do not assume that displaying consent language satisfies any rule | D-35 |
| Wording about age and safety | "Age verified", "safe for teens", and similar claims can be deceptive when the age is self-reported. They are not used anywhere. Counsel reviews all public wording | Permanent rule; before launch |
| TAKE IT DOWN Act, Section 3 (FTC enforcement from 2026-05-19) | Covered platforms need a clear notice-and-removal process for non-consensual intimate imagery, including AI forgeries, and must remove it and known identical copies within 48 hours of a valid request. Counsel decides whether FurMarket is a covered platform. The SFW-only rule does not remove the duty to handle a request | Phase 6 |
| Legal holds versus deletion rights | Preserving evidence can conflict with a deletion request. Define when a hold applies, how long it lasts, and what the privacy notice says | D-25; section 13.5 and 13.8 |
| Legal requests and law-enforcement contact | Who receives a subpoena, warrant, or emergency request, who decides, how it is recorded | Section 13.8 |

## 12. Security review gates

**At every phase review:** threat-model delta written; authorization matrix and registry coverage test green; `npm audit` clean or triaged with reasons; secret scan clean; security header tests green; new endpoints rate-limited; new tables reviewed for constraints, indexes, grants, and row-level security; logs checked for redaction; dependency changes reviewed.

**Additional in Phase 2 onward:** upload fixture suite green.

**Additional from the age-safety milestones onward (proposed):** the age scenario suite is green for every registered surface; no repository function returns another person's content without a `Viewer`; every contact and commission action declares its `age` rule; no moderation record is readable through any public path (tested); every moderation action has a reason, a case reference, and an audit entry; no wording anywhere calls a self-reported age "verified".

**Phase 7 deep review:** ASVS Level 2 walk-through; manual penetration checklist covering each threat in section 3; dependency and install-script review; backup and restore drill; secret rotation drill; break-glass procedure review.

### Review log

**2026-12-15, M1.1 authentication core** (a direct read of the action framework, limiter, auth configuration, accounts and profiles modules, form handling, email, and both migrations, followed by tests for every claim that could only be reasoned about).

| Finding | Severity | Status |
| --- | --- | --- |
| Sign-in resent a confirmation email on every correct-password attempt, capped only per email and IP pair. Whoever registered a stranger's address knows its password, so they could flood it from several IP addresses (sign-up allowed 3 per hour, sign-in far more) | Medium | Fixed: one shared cap of 5 per address per hour across all triggers (ADR-027); integration test |
| The confirmation email greeted the display name the registrant typed, so anyone could put 80 characters of their own text in a FurMarket-branded message to a stranger | Medium | Fixed: the email carries no registrant-supplied text; integration test |
| Mail was sent with a detached promise, which a serverless host can freeze after the response | Low | Mitigated: scheduled through Next's `after()` in a small tested helper (`src/server/http/after-response.ts`: starts the work, hands the promise to `after`, logs failures, and still works outside a request). Whether it survives past the response on Vercel is unverified until a deployment exists |
| `assertAccess` special-cased only `"staff"`, so a future `"admin"` level would have passed for any signed-in user | Low (latent) | Fixed: exhaustive `switch` that fails to compile and fails closed; unit tests |
| `rate_limit_buckets` was never pruned, so attacker-chosen keys grew it without bound | Low | Fixed: bounded opportunistic pruning, windows capped at 7 days; integration tests |
| The Data API shield test covered tables only, while Supabase also exposes views, sequences, and functions | Low | Fixed: generic catalog test, proven to catch a leaked view and function |
| A Server Action called with something other than a form crashed with a 500 | Low | Fixed: it reads as an empty form and fails validation; unit test |
| Better Auth skips `callbackURL` validation when `NODE_ENV` is `test`, so the integration suite was not faithful to production (production was not affected) | Low | Fixed: `disableOriginCheck: false` set explicitly; the production build is also tested end to end |
| Unverified accounts keep their username and email indefinitely, so usernames can be squatted (5 per hour per IP) | Low | Fixed: accounts never confirmed within 7 days are removed with their policy acceptances (about one registration in a hundred clears a bounded batch, and `pruneStaleUnverifiedAccounts` is exported for a scheduled job later). Staff and accounts with audit history are exempt. Tested, including 40 rounds of confirmation racing the clean-up |
| Registering an existing email took about 5 ms less than a new one (measured: 18.2 ms against 23.5 ms, spread 2 to 5 ms), because only a new one creates a profile | Low | Reduced: every registration now takes at least 250 ms (`withMinimumDuration`), whether the address is new, taken, or the username is. Measured afterwards: both sit at about 260 ms and the difference flips sign from run to run (+2.8, -4.8, -0.2 ms), so no systematic signal is left. This only holds while the real work stays under the minimum, so it must be re-measured on production hardware in Phase 7. Per-address and per-IP limits still cap probing at 3 and 5 attempts an hour |
| Better Auth writes its own warnings to the console outside the redacting logger | Info | Open: routed into the logger in M1.3 (R15) |

Verified sound, with the test that shows it: the limiter's single-statement upsert is atomic and parameterized; the sign-in `next` parameter and the confirmation `callbackURL` cannot leave the site; a forged or `null` Origin on a Server Action is refused; the session cookie is `HttpOnly`, `SameSite=Lax`, and `Secure` with the `__Secure-` prefix over https; `role`, `emailVerified`, and `ageAffirmedAt` cannot be set from input; under-13 cannot register; pages for a signed-in person are `no-store`; the securing function is `SECURITY INVOKER` with execute revoked from `PUBLIC`; the audit log is append-only for the application role.

## 13. Age-safety enforcement and investigations (proposed)

**Status: proposed, not built.** This section implements Parts 10 to 17 and 20 of the owner's requirements. The classification model, labels, preferences, and policy module are in the [age safety plan](./AGE_SAFETY.md). The tables are in [database design section 14](./DATABASE_DESIGN.md). Milestone S3 in the [roadmap](./ROADMAP.md) builds it. Everything marked **[legal review]** needs a qualified lawyer before launch.

### 13.1 The policy: what counts as age misrepresentation

FurMarket prohibits **intentionally giving false age information**. The policy applies to every user and is stated in the Terms (13.9), at sign-up (the acknowledgment), and on a help page. It covers:

1. A 15-year-old falsely claiming to be 19.
2. A 30-year-old falsely claiming to be 14.
3. Giving false age information at registration on purpose.
4. Manipulating account information to get around age-based rules.
5. Making alternate accounts with false age groups.
6. Pretending to be a minor or an adult to deceive other users.
7. Trying to get around age-related safety rules through account manipulation.
8. Falsifying age information again after receiving a restriction.

A **good-faith mistake** (a typo, a misunderstanding of the form) is not misrepresentation. It is corrected through the age-status process ([age safety plan section 12](./AGE_SAFETY.md)) without penalty.

### 13.2 Zero tolerance, with due process

- **Policy.** Confirmed _intentional_ misrepresentation is handled with zero tolerance: ordinarily permanent termination.
- **An accusation is never a finding.** A report opens a case. It does not change the account. Nobody is terminated because someone said so.
- **Evidence.**

| Counts as strong evidence | Never enough on its own |
| --- | --- |
| The person's own statements that contradict their recorded age | Appearance, voice, or avatar |
| An admission | Art style, writing style, or interests |
| Repeated changes to the age after a restriction | A single report, or several reports from one person |
| Conflicting age groups across accounts that recorded signals show belong to one person | Someone else's guess |
| Deliberate steps to bypass an age rule, documented in the case | A slow reply to a clarification request |

- **Standard.** Termination requires a finding that intentional misrepresentation is more likely than not **and** at least one piece of evidence beyond the report itself. The owner confirms this standard (D-32). **[legal review]**
- **Protective interim measures.** Authorized staff may restrict or suspend an account immediately when there is a credible safety risk, with a recorded reason. These are reviewed within a target the owner sets (recommended: 72 hours) and are never described as a finding.
- **Documented decisions.** Every final decision records the finding, the evidence summary, the reasoning, who decided, and when. Termination for age misrepresentation should have a second reviewer's concurrence when there are two or more staff (D-32).
- **Notice.** The person is told what was decided and how to appeal, with as much reason as is safe. They are never told who reported them.
- **Not a crime by default.** Age misrepresentation does not automatically constitute a criminal offense. Any legal escalation depends on the law and the facts (13.8).

Possible actions: temporary suspension; permanent termination; hiding the creator profile; removing listings (hidden and kept as records); review of affected commissions ([age safety plan section 10.1](./AGE_SAFETY.md)); blocking re-registration (13.7); other moderation actions; legal escalation (13.8).

### 13.3 Reporting "Suspected Age Misrepresentation"

- **Category** "Suspected Age Misrepresentation", reportable on users, profiles, listings, requests, proposals, and messages, with four sub-reasons: _Suspected minor posing as an adult_, _Suspected adult posing as a minor_, _Suspected bypass of age restrictions_, and _Other age-related safety concern_.
- **The form** takes a description, the relevant account or item (picked from inside FurMarket and snapshotted as evidence), supporting evidence where appropriate, and optional extra context. It asks people not to post other people's private information, and does not accept links to outside sites as the only evidence.
- **Confidential.** The reported account never learns who reported. Only staff can see the reporter.
- **A report starts a review, not a verdict.** It creates a case in `OPEN`. Reports about a `MINOR` or `UNKNOWN` account, or alleging an adult posing as a minor, get high priority.
- **Anti-abuse (T25).** A per-reporter daily limit and a per-target limit; one open age report per reporter and target; reports from a very new account, or from someone the target has blocked, are weighted down and flagged; a high share of dismissed reports lowers priority and can restrict the person's reporting; clearly malicious or retaliatory reporting is itself a policy violation with its own graduated response. Limits are tuned with real data, like the others (section 8).

### 13.4 Investigations: workflow and permissions

States: `OPEN`, `TRIAGED`, `INFO_REQUESTED`, `UNDER_REVIEW`, `DECIDED`, `APPEALED`, `APPEAL_DECIDED`, `CLOSED`, plus a `LEGAL_REVIEW` flag that can be set at any point (13.8).

| Capability (Part 13) | Moderator | Admin |
| --- | --- | --- |
| Review a reported account and its authorized history (age status events, prior cases, restrictions, policy acceptances) | Yes | Yes |
| Examine submitted evidence | Yes | Yes |
| Add notes; request age clarification | Yes | Yes |
| Impose an interim protective restriction | Yes, up to the target in 13.2 | Yes |
| Record findings | Draft | Final |
| Suspend (time-limited) | Propose | Yes |
| Permanently terminate | No | Yes, with a second reviewer's concurrence when available |
| Decide appeals | No | Yes, never the person who made the decision |
| Read a private message | Only the reported item, with a reason, logged | Same |
| Escalate a serious safety concern; set a legal hold | Flag | Yes |

- **Role-based access.** Checked server-side in the staff-only module: `assertAccess("staff")` plus the permission above. Two-factor is required before any staff page loads (10.8).
- **Request for clarification.** The person is notified with a deadline (recommended: 7 days) and a plain description of what is needed. No identity document is requested. If they do not respond, the account stays restricted as `UNKNOWN`. It is never terminated for silence alone.
- **Private messages are never disclosed automatically.** Staff see only the specific reported message or thread, only with a recorded reason and case reference, and only where that is legally appropriate. **[legal review]**
- **No self-moderation.** Staff cannot act on their own accounts or on cases involving people they have a recorded conflict with.

### 13.5 Records, audit, and protecting them

| Required record (Part 13) | Where |
| --- | --- |
| Administrator responsible | `audit_logs.actor_id` and `actor_role` |
| Action performed | `audit_logs.action` (`moderation.*` and `age.*` names) |
| Reason for the action | `audit_logs.reason`, required for those actions by a CHECK |
| Relevant account | `audit_logs.target_type` and `target_id` |
| Timestamp | `audit_logs.created_at` |
| Investigation reference | New `audit_logs.case_id` |
| Appeal status, if applicable | New `audit_logs.appeal_id`, plus the appeal's own state |

- The audit log is already append-only for the application role. Case notes are append-only too (a correction is a new note). Evidence is a snapshot taken when it is attached and is never edited.
- Cases, evidence, notes, appeals, and blocked identifiers live in tables with the same protection as every other table: deny-all row-level security, no grants for the hosting platform's API roles, no hosting-platform client in the app, and a staff-only repository. There is **no public path** to any of them (tested like T20).
- **Retention.** Case records are kept until closure plus the window the owner sets (D-25), unless a legal hold applies. A deletion request does not erase held records, and the privacy notice says so. **[legal review]**
- Messages to the affected person never contain the reporter's identity, internal notes, or other people's data.

### 13.6 Appeals

- **Who and when.** The person affected by a restriction, suspension, termination, or age classification decision, within a window the owner sets (recommended: 30 days from the notice).
- **How.** A form reachable from the notice through an emailed, expiring, single-use link, so a suspended or terminated person can use it without signing in. It takes a statement and optional context, is rate-limited, and asks for no identity document.
- **Who decides.** A different staff member from the one who made the original decision (D-23). While there is only one administrator, an independent second reviewer has to be arranged. That is an open staffing question (D-32).
- **Outcomes.** Upheld, modified, or overturned. Overturning restores the account or classification, lifts the blocked identifier, and is recorded. The decision and reasons are recorded and sent to the person.
- **Targets** (owner to confirm): acknowledge within 3 days, decide within 14. Interim restrictions stay unless the reviewer lifts them.

### 13.7 Ban evasion

- On termination, a keyed hash (HMAC-SHA-256 with a server-side secret) of the **normalized email** goes into `blocked_identifiers`, with the case and an expiry. The raw address is not kept there. Registration checks it and answers exactly as it does for any other registration ("check your email"), so the block cannot be probed. No account is created.
- **No device fingerprinting in the MVP.** It is invasive, easy to defeat, and produces false positives. IP addresses are only a risk signal shown to staff during a case, never an automatic block, because many people share an address.
- Staff can record "suspected same person" between accounts in a case, with the evidence. The usual process and standard apply.
- The identifier is kept for a period the owner sets (recommended: 24 months, D-33) and is lifted if an appeal succeeds.
- **Honest limit:** a determined person can use another email address. This control raises the effort and keeps decisions consistent. It does not make evasion impossible, and the docs never claim it does.

### 13.8 Legal escalation

- **Nothing is automatic.** An age-policy violation alone never triggers contact with law enforcement.
- **Escalation triggers a human review.** Staff set `LEGAL_REVIEW` on the case when they see apparent child sexual exploitation material or enticement; a credible threat to someone's safety; a valid legal request (subpoena, warrant, court order); or reason to believe an account belongs to a child under 13.
- **Procedure.** The reviewer (the owner or an admin, with counsel) decides what to do, records it, and preserves the evidence under a **legal hold**. Disclosures go only through the named legal contact and are logged. A hold pauses `eraseUserData` and retention purges for the held records.
- **Content that may need reporting.** In the US, 18 U.S.C. § 2258A requires covered providers to report apparent child sexual exploitation violations to NCMEC's CyberTipline, and the REPORT Act of 2024 extended preservation of the reported material to one year. FurMarket needs a written procedure, a named person who files, and counsel's confirmation of how the law applies, before any public launch. **[legal review]**
- **An account found to belong to someone under 13.** Suspend, stop processing, and follow counsel's instruction on deleting or seeking parental consent. The COPPA analysis is in section 11. **[legal review]**
- Nothing in this section is approved legal text, and the owner must not present it as such.

### 13.9 User-facing wording, and what needs a lawyer

**Terms of Service: a new "Age accuracy" section** (the owner's suggested wording, to be reviewed by counsel before launch):

> All FurMarket users are required to provide truthful and accurate information regarding their age eligibility. Intentionally misrepresenting your age, including falsely identifying yourself as either a minor or an adult, is a serious violation of FurMarket's Terms of Service. Users found to have deliberately misrepresented their age may have their accounts permanently terminated. FurMarket reserves the right to suspend accounts during investigations, restrict access to platform services, and take additional action as permitted or required by applicable law. Where circumstances warrant, FurMarket may cooperate with appropriate legal authorities. FurMarket is committed to maintaining a safe environment for all users, including minors and adults.

**Registration acknowledgment** (unchecked, required, recorded with the timestamp and policy version):

> I confirm that the age information I have provided is truthful and accurate. I understand that intentionally misrepresenting my age may result in permanent account termination and additional action where legally appropriate.

**Legal and privacy readiness (Part 22): every item is unresolved until counsel has reviewed it.** The topics are age eligibility, parental consent, privacy protections for minors, data minimization, the limits of age assurance, account deletion, user reporting, marketplace obligations, data retention, moderation procedures, legal escalation, and consumer protection. The table in section 11 lists what each needs. FurMarket must not be described as legally compliant, or as "age verified", anywhere until that review is done.
