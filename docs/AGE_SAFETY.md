# FurMarket — Age Safety Plan

**Status: PROPOSED.** Written 2026-12-15 in response to the owner's master requirements update. Section 2 describes what exists today. **Sections 3 to 14 are a design that is not built yet.** Nothing changes in code or in the database until the owner approves this plan and answers the open decisions (section 15, [decisions D-27 to D-39](./DECISIONS.md)).

Companion documents: [Security and moderation](./SECURITY_AND_MODERATION.md) (misrepresentation policy, investigations, appeals, legal flags: section 13) · [Database design](./DATABASE_DESIGN.md) (proposed tables: section 14) · [Roadmap](./ROADMAP.md) (milestones S1 to S3) · [Decisions](./DECISIONS.md) · [Checklist](./CHECKLIST.md)

Nothing here is legal advice. Anything that needs a lawyer is marked **[legal review]** and collected in [security plan section 11](./SECURITY_AND_MODERATION.md).

## 1. In plain words

1. Every account has an **age group**: **13-17**, **18+**, or **Age Not Established**. In code these are `MINOR`, `ADULT`, and `UNKNOWN`.
2. The group comes from what the person told us when they signed up. We cannot check it, so we always call it **self-reported** and never "age verified".
3. Only the server can change an age group, and every change leaves a permanent record. A profile settings form can never change it.
4. Adults can choose to hide under-18 and unknown accounts from their browsing, refuse new contact from them, and limit commissions to adults. The server checks these rules on every request, not just in the interface, so a hand-made request cannot get around them.
5. Accounts under 18 (and accounts with no established age) get extra protections that they cannot switch off.
6. If someone is suspected of lying about their age, staff investigate with a fair process. Deliberate, confirmed lying normally ends in permanent termination, and the person can appeal.

## 2. What exists today (verified in the repository, 2026-12-15)

- `users.age_group` (`ADULT` or `TEEN_13_17`) and `users.age_affirmed_at`, set from the sign-up form and never changed afterwards. The sign-up form has one question with two answers: "18 or older", or "13 to 17, and a parent or guardian has agreed to the Terms and Privacy Policy for me". There is no way to say "under 13", so the only barrier is the person's honesty.
- No birth date, birth month, or birth year is collected.
- The signed-in `Actor` carries `ageGroup`. The only behavior it drives today is the profile default (`initialPrivacy`): nobody starts search-indexable, and teen accounts also start visible to signed-in members only (D-26). The rule that teen accounts *cannot turn indexing on* is planned for M1.4 and is not built.
- The account page shows the person's own group. The draft Terms page says FurMarket is for people 13 and older, and that under 18 a parent or guardian must agree.
- **Absent:** the `UNKNOWN` value, the acknowledgment checkbox, labels on other people's profiles (no such pages exist yet), Age Preferences, any age rule, reports, investigations, suspension, termination, appeals.
- **No discovery, listing, request, proposal, messaging, or commission feature exists yet.** The age rules therefore have nothing to be applied to today. The design below builds the rule once, tests it against the database, and applies it to each surface as that surface is built (section 8).

One earlier statement now conflicts with the new requirements: [D-26 and security plan section 10.9](./SECURITY_AND_MODERATION.md) say the age group is "never public", while Part 4 of the owner's update asks for visible age-group labels. Decision D-30 resolves it.

## 3. The classification model (proposed)

### 3.1 The three values

| Code | Label shown | Meaning |
| --- | --- | --- |
| `MINOR` | 13-17 | Reported as 13 through 17 |
| `ADULT` | 18+ | Reported as 18 or older |
| `UNKNOWN` | Age Not Established | No usable age information, or the age is under review |

People under 13 cannot register at all (section 4), so there is no value for them.

### 3.2 How sure are we? (`age_basis`)

| Basis | Meaning | Can it happen today? |
| --- | --- | --- |
| `SELF_ATTESTED` | The person told us | Yes, and it is the only one in use |
| `STAFF_CONFIRMED` | Staff reviewed a dispute and accepted the person's explanation. Still not an identity check | After S3 |
| `VERIFIED` | An approved verification method confirmed it | **No.** It does not exist in the database. It can only be added by a migration, and none will be written until the owner approves a verification method (section 13) |

The label "verified" appears in the interface only for `VERIFIED`. Everything else says "self-reported".

### 3.3 Data kept, and why (data minimization)

| Data | Kept? | Reason |
| --- | --- | --- |
| Classification and basis | Yes | The rules need them |
| Birth month and year | **Only while the account is `MINOR` or `UNKNOWN`-pending** | It is the only way to move someone to `ADULT` automatically at 18. It is deleted the moment the account becomes `ADULT`. For people who sign up as adults it is used to compute the classification and **never stored** |
| Exact birth date, exact age | Never | Not needed. The month granularity is deliberately coarse |
| Identity documents | Never | No verification exists (section 13) |
| `adult_from` (first day of the month after the 18th-birthday month) | While `MINOR` | Drives the automatic move |

**Counting rule, used for both 13 and 18.** Because only the month is known, FurMarket assumes the birthday is the *last* day of the stated month. A person counts as 13 (or 18) from the first day of the following month. Example: born March 2008, the 18th birthday falls in March 2026, so the account becomes `ADULT` on 1 April 2026. That is never early and at most about a month late, which errs on the safe side.

### 3.4 Missing means unknown

If an account has no age record (a bug, a half-finished step, a legacy account), the policy treats it as `UNKNOWN`, the most restrictive value. No failure can leave an account less protected than it should be.

### 3.5 Who may change a classification

Only the `age-safety` module, through these named operations. Each writes an `age_status_events` row in the same transaction (a database trigger refuses a change without one, section 14 of the [database design](./DATABASE_DESIGN.md)).

| Operation | Who triggers it | Effect |
| --- | --- | --- |
| Register | The sign-up flow | Creates the first record from the birth month and year |
| Age up | A daily job, and also checked when the person signs in | `MINOR` becomes `ADULT` on `adult_from`. Clears the stored birth month and year |
| Complete age status | The person, once, for `UNKNOWN` accounts that have no restriction history | `UNKNOWN` becomes `MINOR` or `ADULT` from the new birth month and year and a fresh acknowledgment. Rate-limited |
| Request a correction | The person | Account becomes `UNKNOWN` (restricted like a minor) until staff review it. Applies in both directions, because an adult claiming to be a minor is as risky as the reverse |
| Staff decision | Authorized staff, with a case and a written reason | Any change, audited. The only way an account moves from `ADULT` to `MINOR` |

### 3.6 Transitions at a glance

```text
sign-up ──► MINOR ──(first day of the month after the 18th-birthday month)──► ADULT
sign-up ──► ADULT
legacy account ──► UNKNOWN ──(person completes age status)──► MINOR or ADULT
MINOR or ADULT ──(person asks for a correction, or staff request clarification)──► UNKNOWN ──(staff review)──► MINOR or ADULT
```

## 4. Registration (proposed)

1. **Age check comes first, on its own step.** The first screen asks only for a birth month and year (neutral wording, no mention of any minimum age). Nothing else about the person is collected or stored before this answer. The FTC's published guidance on age screens (reported by law-firm summaries; the FTC page itself could not be fetched) says a general-audience site may use an age screen if it collects no personal information before collecting age and then blocks under-13 visitors. **[legal review]**
2. **Under 13:** the person sees "We can't create an account for you." with a link to the Terms. Nothing is stored (no email, no birth data). A short-lived cookie and the existing per-address limits make an immediate retry harder. This is friction, not security, and the plan never claims otherwise.
3. **13 and over:** the server computes the classification and carries only that result (and, for minors, the birth month and year) to step two in a signed, short-lived, `HttpOnly` cookie. No database row exists until step two succeeds.
4. **Step two: account details**, plus for `MINOR` the existing statement that a parent or guardian has agreed to the Terms and Privacy Policy (owner decision D-03). Whether that statement is enough is a legal question, not an assumption. **[legal review]**
5. **Age accuracy acknowledgment (Part 17).** An unchecked, required checkbox: "I confirm that the age information I have provided is truthful and accurate. I understand that intentionally misrepresenting my age may result in permanent account termination and additional action where legally appropriate." The server rejects a submission without it (not only the browser). The acceptance is stored in `policy_acceptances` with the key `AGE_ACCURACY`, the policy version, and the timestamp.
6. **No back door.** Only email and password sign-up exists. Any future sign-in method (for example a social login) must create the account through the same server operation. An account without an age record is `UNKNOWN`, and `getActor` sends it to the age screen before it can do anything else.
7. **Legacy accounts** (everything created before this change): all become `UNKNOWN` and complete the age screen on their next sign-in. Nothing is auto-classified as an adult. The old `age_group` value is kept in a `legacy_age_group` column for one release for traceability, then dropped. Because nothing is deployed, the only legacy accounts are development and test accounts, but the migration is written and tested as if they were real (section 14, scenario 25).

## 5. Age-group labels (proposed)

| Group | Text | Shape cue | Accessible name |
| --- | --- | --- | --- |
| `MINOR` | 13-17 | Outlined | "Age group: 13 to 17, self-reported" |
| `ADULT` | 18+ | Solid | "Age group: 18 and over, self-reported" |
| `UNKNOWN` | Age Not Established | Dashed outline | "Age group not established" |

- One `AgeBadge` component built on the existing `Badge`. The text and the shape carry the meaning, so color is never the only signal, and the contrast is covered by the existing token tests.
- Next to the badge, a "What does this mean?" disclosure explains: "Age groups are self-reported. FurMarket cannot confirm them." It uses the existing keyboard-accessible patterns, since a Tooltip component does not exist.
- Shown wherever one person's identity is shown to another: profiles, creator profiles, listing and request cards, proposals, message headers, search results. Never an exact age, never a birth date, never in public API objects beyond the label.
- **Who sees the label is open (D-30).** Part 4 says "public profiles". Showing "13-17" to everyone, including logged-out visitors and search engines, helps anyone who wants to find young people. Recommended: signed-in viewers only. The owner decides.

## 6. Age Preferences (proposed)

Location: **Settings > Privacy & Safety > Age Preferences.** The page appears only when the settings exist and work.

| Setting (exact label) | Who sees the control | Default | Effect | Visible to others? |
| --- | --- | --- | --- | --- |
| Show Only 18+ Accounts | `ADULT` | Off | Hides `MINOR` and `UNKNOWN` accounts' content from this person's discovery (section 7.3) | No |
| Only Allow Interactions With 18+ Accounts | `ADULT` | Off | Blocks new direct contact in **both** directions (section 7.3) | No |
| Accept Commissions From 18+ Clients Only | `ADULT` with a creator profile | Off | Marks the creator's listings and refuses `MINOR` and `UNKNOWN` clients | **Yes**, as an eligibility note on listings |
| Accept Proposals From 18+ Creators Only | `ADULT` | Off | Refuses proposals from `MINOR` and `UNKNOWN` creators on this person's requests | **Yes**, as an eligibility note on requests |

- Discovery and interaction are **separate settings** (Part 5).
- The two commission settings are public eligibility rules, so people know before they try. The first two are private preferences that are never shown or hinted at.
- Because a person can be both client and creator, every rule is evaluated per person, not per role: switching hats cannot bypass anything (scenario 24).
- Each control has its description from the requirements, uses the existing accessible switch component, saves through a Server Action, and confirms with a toast plus text on the page.
- **`MINOR` accounts** see a plain-language explanation of the protections in section 9, with no adult-only controls. **`UNKNOWN` accounts** see why their age is not established, what is restricted (section 11), and a button to complete their age status (section 12).
- The database refuses an adult-only flag on a non-adult row (section 14 of the database design), so even a bug cannot store one.

## 7. The age policy: one place decides (proposed)

### 7.1 Where it lives

A new module `src/modules/age-safety/`: `policy.ts` (pure functions with no database access, so they are easy to test exhaustively), `viewer.ts`, `repository.ts` (the only file that touches the database, matching the existing lint rule), `service.ts`, and `index.ts`.

### 7.2 What it answers

| Function | Question | Returns |
| --- | --- | --- |
| `visibleToViewer(viewer)` | Which owners' content may this viewer see in lists and searches? | A database filter that every list query includes |
| `canView(viewer, owner)` | May this viewer open this one item? | allowed or not |
| `canInteract(initiator, recipient, kind)` | May this person start this contact (message, inquiry, proposal, invitation, follow request)? | allowed, or blocked with an internal reason |
| `canTransact(client, creator, kind)` | May this client and creator start, accept, or continue a commission? | allowed, or blocked with an internal reason |

### 7.3 The rules

**Discovery** (applies to directories, search, galleries, listings, request boards, recommendations, feeds, and counts):

| Viewer's "Show Only 18+" | Owner `ADULT` | Owner `MINOR` | Owner `UNKNOWN` |
| --- | --- | --- | --- |
| Off (default) | Shown | Shown, subject to the owner's own visibility choices | Shown, subject to the owner's own visibility choices |
| On | Shown | **Hidden** | **Hidden** |

**Direct contact.** The first failing rule blocks it:

1. Either account is suspended, restricted from this feature, or terminated.
2. Either person has blocked the other.
3. The recipient has "Only Allow Interactions With 18+ Accounts" and the initiator is not `ADULT`. **Reverse:** the initiator has the setting and the recipient is not `ADULT`.
4. **First contact is structured** (recommended, D-31): between an adult and a minor or unknown account, and between two minor or unknown accounts, contact may start only inside an inquiry, proposal, or commission, never as a cold message. Adults messaging adults is unaffected. This also removes the easiest route for an adult posing as a minor to message minors directly.

**Commissions** (client C, creator R, any of: inquiry, invitation, proposal, acceptance, new commission) are allowed only if all of these hold, in addition to the direct-contact rules:

- not (R has "Accept Commissions From 18+ Clients Only" and C is not `ADULT`)
- not (C has "Accept Proposals From 18+ Creators Only" and R is not `ADULT`)
- the policy for minors as commission parties (D-31): recommended, allowed only through the structured flow with the safeguards in section 9; the stricter option is "not in the MVP".

### 7.4 What the person is told

When something is blocked the message is neutral and never reveals another person's private setting: **"This user is not accepting interactions from your account's age group."** When the block comes from the person's *own* setting, the message says so and links to Age Preferences ("Your Age Preferences don't allow this."), because that is their own information. The internal reason is logged without any personal detail.

## 8. How enforcement cannot be forgotten (proposed)

The risk is not the rule, it is the one query that forgets to apply it. Four layers guard against that:

1. **The compiler.** Repository functions that return other people's content take a required `Viewer` argument, and a `Viewer` can only be built by `getViewer()`. Leaving it out is a compile error, and the shared `visibleToViewer` filter is merged into every such query.
2. **The action registry.** `defineAction` gains an `age` declaration (for example `age: { kind: "interaction", target: ... }`). The runner evaluates it before the handler runs, and the existing registry test fails for any action in the contact or commission category that lacks one.
3. **The database.** A CHECK constraint refuses adult-only flags on non-adult rows, and a trigger refuses a classification change that has no matching `age_status_events` row.
4. **The tests.** One scenario suite (section 14) runs against every registered surface with all viewer, owner, and setting combinations. A new surface cannot merge without its row in that suite.

Further rules: counts, facets, autocomplete, recommendations, and "similar" lists use the same filter (a count that includes hidden accounts leaks their existence); nothing viewer-specific goes into a shared cache (signed-in pages are already `no-store`, ADR-021); `MINOR` and `UNKNOWN` profiles are never in a sitemap and always carry `noindex`.

**What can be tested before the surfaces exist:** the pure policy (every combination), the database filter against seeded rows, the constraints, the migration, and the registration and settings flows. **What cannot:** scenarios that need real listings, messages, or commissions. Those are tracked as "policy tested, surface pending" in the [checklist](./CHECKLIST.md) and completed as each surface ships. Nothing is called complete before then.

## 9. Protections that `MINOR` and `UNKNOWN` accounts cannot turn off (proposed)

| # | Protection (Part 8) | Enforced by | Available when |
| --- | --- | --- | --- |
| 1 | Restrictive messaging: no cold messages (section 7.3, rule 4) | `canInteract` | With messaging (Phase 6) |
| 2 | Unsolicited-contact protection from adults | `canInteract` | Phase 4 and 6 |
| 3 | Profile defaults: signed-in-only visibility, never search-indexed | Already built for teens; extended to `UNKNOWN` | S1 |
| 4 | Limited personal information: no precise location field exists; contact links hidden by default | Profile rules | M1.4 |
| 5 | Report and block always available, and cannot be disabled | UI and policy | Phase 6 |
| 6 | Plain-language safety explanation | Age Preferences page | S2 |
| 7 | No sharing of private contact details (email, phone, handles) in conversations that involve a minor or unknown account. A pattern check warns and blocks; it is imperfect and the docs say so | Message service | Phase 6 |
| 8 | Extra moderation: reports involving these accounts get elevated priority and a named escalation path | Moderation queue | S3 |
| 9 | Commission eligibility: structured flow only, adult settings honored, no off-platform pressure; or "not in the MVP" (D-31) | `canTransact` | Phase 4 and 5 |
| 10 | No bypass: roles do not matter, adult-only settings cannot be enabled (database CHECK), classification cannot be edited | Constraints, module boundary | S1 and S2 |

Parental-consent workflows are **not** designed here. The sign-up statement stays as the owner decided, and counsel decides whether anything more is required before launch (D-35). **[legal review]**

## 10. Existing conversations, commissions, proposals, saved items, follows, and age changes (proposed policy)

Age settings can change after people already have a relationship. The rule is: **tighten the future, never rewrite the past, and never leave anyone stranded.**

| Situation | What happens | Never |
| --- | --- | --- |
| An adult turns on "Only Allow Interactions With 18+ Accounts" while a conversation with a minor or unknown account exists | The conversation becomes read-only for new messages. History stays visible to both. Report and block stay available. The person who was cut off sees the neutral message | Delete messages; reveal why |
| An active commission is affected | It moves to a staff-visible **age review** hold, with an admin workflow (section 10.1). Agreement records are preserved | Silent cancellation; leaving an obligation unresolved |
| A pending proposal or inquiry conflicts with a new setting | It is closed with a visible "closed by age policy" status and a neutral notice to the sender. The content is kept | Silent deletion |
| Saved listings and saved requests | Kept. Hidden from lists while a discovery filter excludes them, and they reappear when the filter is off | Delete the save |
| Existing follows | Kept. New follow requests are blocked as direct contact. Feeds apply the discovery filter | Remove follows silently |
| A `MINOR` becomes `ADULT` | Protections lift. Adult-only settings stay off until the person chooses them. Existing relationships stay as they are | Turn anything on automatically |
| An `ADULT` is corrected to `MINOR` or `UNKNOWN` by a decision | Adult-only settings are cleared in the same transaction (the constraint requires it). Conversations with adults are paused for staff review | Continue unreviewed |

### 10.1 Commissions affected by age rules: the admin workflow

A staff queue lists commissions on hold. For each, staff can record one of: **continue under mediation** (the parties may continue, messages are staff-visible, with their notice), **mutual cancellation** (both agree, recorded), **cancel with notice** (reason recorded, both parties told), or **escalate** (security plan section 13.8). Every outcome keeps the agreement snapshot ([ADR-013](./DECISIONS.md)) and writes an audit entry. The platform holds no money in the MVP, so any financial matter is between the parties and the note says so.

## 11. Accounts with `UNKNOWN` age (proposed, D-29)

Recommended: **restricted like `MINOR` until resolved.** The person can browse public safe content, save items, report, block, and complete their age status. They cannot start direct contact, send inquiries or proposals, or publish listings or requests. This means a legacy account needs one short step to regain full use. The alternative (treating `UNKNOWN` like an adult) is not recommended because it would let an unestablished age bypass every protection.

## 12. Age-status updates and disputes (proposed)

- **Complete age status** (legacy or missing record): birth month and year plus a fresh acknowledgment. Applied immediately as `SELF_ATTESTED` when the account has no restriction or case history. Otherwise it goes to review.
- **Request a correction** (wrong year, changed mind): the account becomes `UNKNOWN` while staff review a short explanation. Outcomes: accept the claim (`STAFF_CONFIRMED`), keep the previous value, or open a misrepresentation case. A good-faith typo is not punished.
- **A person disputes a decision** (for example after a report): the appeal process in [security plan section 13.6](./SECURITY_AND_MODERATION.md).
- No identity document is ever requested or stored. Staff judge on the person's statement, the account's own history, and other recorded evidence, never on appearance, art style, or writing style alone.

## 13. Age verification (Part 14): not built, and not recommended yet

- The platform uses **self-attestation** and says so. "Verified" is reserved for the `VERIFIED` basis, which cannot be set until the owner approves a method.
- If stronger assurance is ever needed, the safest shape is a **third-party hosted check that returns only pass or fail**, so FurMarket never stores identity documents or face images, and no document is ever uploaded to ordinary profile or portfolio storage. The provider evaluation covers: privacy protections, security practices, data retention, accuracy of age results, integration effort, cost, and the applicable law.
- A February 2026 FTC statement, as summarized by Keller and Heckman (March 2026), says the FTC will not bring COPPA actions against general-audience operators that collect information solely to determine age, if they use it only for that purpose, delete it promptly, keep it secure, give clear notice, use a method likely to be reasonably accurate, and comply with COPPA otherwise. Counsel must read the primary text before this is relied on. **[legal review]**
- No verification service is implemented or contracted without the owner's approval.

## 14. Test plan for the 25 required scenarios (Part 21)

Layers: **U** pure-policy unit tests · **I** integration tests on real PostgreSQL · **E** Playwright end-to-end. "Surface" means the scenario needs a feature that does not exist yet, so the surface-level test is written with that feature and the policy-level test is written first. A scenario is not marked tested until it has actually run.

| # | Scenario | Layers | Needs (surface) |
| --- | --- | --- | --- |
| 1 | Adult browsing, filter off | U, I | Directory, listings (Phase 3) |
| 2 | Adult browsing, filter on | U, I | Directory, listings (Phase 3) |
| 3 | Minor browsing public safe content | U, I, E | Directory (Phase 3) |
| 4 | Adult contacts a minor while adult-only interactions is on | U, I | Messaging (Phase 6) |
| 5 | Minor contacts an adult who restricts interactions | U, I | Messaging (Phase 6) |
| 6 | Minor proposes on an adult-only request | U, I | Requests and proposals (Phase 4) |
| 7 | Minor opens an adult-only listing | U, I | Listings (Phase 3) |
| 8 | Existing conversations after a preference change | U, I | Messaging (Phase 6) |
| 9 | Existing commissions after a classification change | U, I | Commissions (Phase 5) |
| 10 | `MINOR` to `ADULT` transition, including month boundaries | U, I | None |
| 11 | `UNKNOWN` accounts | U, I, E | None for the rules; surfaces later |
| 12 | Direct API requests that try to bypass restrictions | I, E | Each surface |
| 13 | Unauthorized classification change | U, I, E | None |
| 14 | Restricted content in search or recommendations | U, I | Search (Phase 3) |
| 15 | Age-status updates | U, I, E | None |
| 16 | Age misrepresentation reports | I, E | Reports (S3) |
| 17 | Administrative investigations | I, E | Cases (S3) |
| 18 | Suspension enforcement | I, E | S3 |
| 19 | Permanent termination | I, E | S3 |
| 20 | Appeals processing | I, E | S3 |
| 21 | Registration acknowledgment validation | U, I, E | None |
| 22 | Unauthorized access to moderation records | I, E | S3 |
| 23 | Ban-evasion attempts | I, E | S3 |
| 24 | Manipulating preferences through account roles | U, I | Listings and requests |
| 25 | Database migration safety | I | None. The harness applies migrations up to the previous one, inserts legacy-format rows, applies the new migration, and asserts the result |

## 15. Open decisions

Questions for the owner are recorded as [D-27 to D-39](./DECISIONS.md) with recommended defaults: what age data to collect, legacy accounts, `UNKNOWN` capabilities, label visibility, adult and minor contact and commissions, moderation staffing, ban-evasion scope, sequencing, parental consent, environments, license, and mail delivery.

## 16. Sources checked (2026-12-15)

- FTC, [Complying with COPPA: Frequently Asked Questions](https://www.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions) and [Not Just for Kids' Sites](https://www.ftc.gov/business-guidance/resources/childrens-online-privacy-protection-rule-not-just-kids-sites): actual-knowledge standard and age screens (read through search extracts; the FTC pages blocked direct fetching).
- Keller and Heckman, [FTC issues COPPA enforcement policy statement promoting age-verification technology](https://www.khlaw.com/insights/ftc-issues-coppa-enforcement-policy-statement-promoting-age-verification-technology) (2026-03-04).
- Finnegan, [COPPA's amended rule is now in full effect](https://www.finnegan.com/en/insights/articles/coppas-amended-rule-is-now-in-full-effect-what-operators-need-to-know.html): amended Rule published 2025-04-22, effective 2025-06-23, compliance deadline 2026-04-22.
