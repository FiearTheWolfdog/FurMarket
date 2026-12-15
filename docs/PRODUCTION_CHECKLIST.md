# FurMarket — Production Launch Checklist

**Status:** PROPOSED, started 2026-12-15 · **Last updated:** 2026-12-15 · FurMarket is **not deployable to the public yet**. The "do not mark complete unless verified" rule applies: an item is `[x]` only when it was actually checked, and the evidence is in the right-hand column. Everything else stays `[ ]` with a note about what is missing.

Companion documents: [Deployment guide](./DEPLOYMENT.md) · [Age safety plan](./AGE_SAFETY.md) · [Security and moderation](./SECURITY_AND_MODERATION.md) · [Checklist](./CHECKLIST.md) · [Roadmap](./ROADMAP.md)

## Launch gates

Public launch needs **all** of the following. The owner decides, in writing, on anything accepted instead of finished.

1. Every item below is checked, or accepted as a known risk by the owner.
2. The owner has explicitly approved the production deployment. Nothing deploys to the public automatically.
3. Counsel has reviewed the items marked **[legal review]** in the [security plan](./SECURITY_AND_MODERATION.md). FurMarket must not be called compliant, safe, or "age verified" before then.
4. Someone is named to handle reports, appeals, and child-safety escalations, with written procedures.
5. A person other than the builder has deployed to staging from the docs alone.

## Application

| Item | Done | Evidence or what is missing |
| --- | --- | --- |
| Production build successful | [x] | Fresh clone on Windows and the GitHub Actions run on Linux (2026-12-15). `check:build-routes` confirms no dev-only routes |
| Required pages functional | [ ] | Only registration, sign-in, email confirmation, the account page, and the draft legal pages exist. The launch page set is not defined yet |
| Responsive layouts tested | [ ] | Tested at 320, 375, 768, and 1280 px for the pages that exist. New pages are untested |
| Error handling reviewed | [ ] | Error, not-found, and global-error pages and the action error taxonomy are tested. A launch review has not been done |
| Robots `noindex` removed at launch only | [ ] | The whole site is `noindex` today, deliberately |
| Manual keyboard and screen-reader pass | [ ] | Automated axe checks pass; a person has not done the pass |

## Authentication

| Item | Done | Evidence or what is missing |
| --- | --- | --- |
| Registration functional | [ ] | Passes locally and in CI end-to-end. Not yet on a deployed staging environment |
| Login functional | [ ] | Same |
| Account recovery functional | [ ] | Not built (M1.3) |
| Authorization tested | [ ] | The matrix and registry tests pass for what exists. The launch feature set does not exist yet |
| Real mail transport working | [ ] | Not built (D-16). Production refuses to start without it |

## Age safety

| Item | Done | Evidence or what is missing |
| --- | --- | --- |
| Age classifications functional | [ ] | NOT STARTED (S1). Only a self-reported two-value group exists |
| Age labels displayed | [ ] | NOT STARTED (S1) |
| Adult discovery filters functional | [ ] | NOT STARTED (S2, then each surface) |
| Adult interaction restrictions functional | [ ] | NOT STARTED (S2) |
| Minor protections functional | [ ] | NOT STARTED. Only the profile defaults exist |
| Commission restrictions functional | [ ] | NOT STARTED (S2, Phases 4 and 5) |
| All 25 age scenarios tested | [ ] | 0 of 25 |
| No wording calls a self-reported age "verified" | [ ] | Not scanned yet. The README and docs say "self-reported" |

## Moderation

| Item | Done | Evidence or what is missing |
| --- | --- | --- |
| Reporting functional | [ ] | NOT STARTED (S3) |
| Age misrepresentation reporting functional | [ ] | NOT STARTED (S3) |
| Suspension functional | [ ] | NOT STARTED (S3) |
| Termination functional | [ ] | NOT STARTED (S3) |
| Appeals functional | [ ] | NOT STARTED (S3) |
| Audit logging functional | [ ] | The audit log table and its append-only protection exist and are tested. Moderation actions do not exist yet |
| Staff two-factor enforced | [ ] | Not built |
| Named responder, written escalation procedure, NCMEC reporting procedure | [ ] | Not written. **[legal review]** |
| Notice-and-removal process for non-consensual intimate imagery | [ ] | Not built. **[legal review]** |

## Database

| Item | Done | Evidence or what is missing |
| --- | --- | --- |
| Production database configured | [ ] | No Supabase project exists. The bootstrap SQL is an untested draft |
| Migrations reviewed | [ ] | The two existing migrations were reviewed and pass on PostgreSQL. Later ones are not written. Nothing has run on Supabase |
| Backups configured | [ ] | Not configured. Plan in the deployment guide |
| Restore drill done | [ ] | Never practiced |
| Access permissions tested | [ ] | The role, grant, and row-level-security tests pass on local and CI PostgreSQL. Not run on Supabase |
| Data API disabled and verified | [ ] | Not done |

## Storage

| Item | Done | Evidence or what is missing |
| --- | --- | --- |
| Persistent storage configured | [ ] | Not applicable yet: no uploads exist (Phase 2, D-14) |
| Upload security tested | [ ] | Not applicable yet |
| Private files protected | [ ] | Not applicable yet |

## Security

| Item | Done | Evidence or what is missing |
| --- | --- | --- |
| Secrets protected | [ ] | Repository side verified (scan, `.gitignore` tests, fresh clone). The production secret store does not exist yet |
| API authorization tested | [ ] | The matrix covers today's operations. The launch set does not exist |
| Rate limiting reviewed | [ ] | Values are documented and tested for existing flows, and are to be tuned with real data (Phase 7) |
| Security vulnerabilities reviewed | [ ] | `npm audit` shows 0 vulnerabilities and a written review of M1.1 exists. The Phase 7 deep review is pending |
| Client IP header verified on the host | [ ] | Not done (deployment guide section 12, item 6) |
| GitHub secret scanning and push protection on | [ ] | Not confirmed (owner setting) |
| Branch protection on `main` (CI required) | [ ] | Not set (owner setting) |
| GitHub Actions pinned to commit SHAs | [ ] | Pinned to major tags today |
| Two-factor on GitHub, Vercel, Supabase, the registrar, and mail accounts | [ ] | Not confirmed |

## Legal

| Item | Done | Evidence or what is missing |
| --- | --- | --- |
| Terms of Service reviewed | [ ] | A draft exists. **[legal review]** |
| Privacy Policy reviewed | [ ] | A draft exists. **[legal review]** |
| Age policy reviewed | [ ] | Proposed in the [age safety plan](./AGE_SAFETY.md). **[legal review]** |
| Parental-consent requirements reviewed | [ ] | **[legal review]** (D-35) |
| COPPA actual-knowledge procedure reviewed | [ ] | **[legal review]** |
| Outstanding legal issues identified | [x] | Listed in [security plan section 11](./SECURITY_AND_MODERATION.md). The issues are identified, not resolved |
| License chosen (D-22) | [ ] | The public repository has none |
| Copyright (DMCA) agent and process (D-17) | [ ] | Not done |

## Deployment

| Item | Done | Evidence or what is missing |
| --- | --- | --- |
| GitHub repository prepared | [x] | <https://github.com/FiearTheWolfdog/FurMarket>: hardened `.gitignore`, secret scan, README, initial commit `545ffc8`, CI passing |
| Vercel configuration reviewed | [ ] | No Vercel project exists |
| Environment variables configured | [ ] | None configured anywhere |
| Staging deployment tested | [ ] | No staging environment exists |
| Log retention and monitoring chosen | [ ] | Not chosen. The free plan keeps 1 hour of runtime logs |
| Custom domain connected and tested | [ ] | Not purchased or configured. Needs the owner's approval |
| Production deployment approved | [ ] | Not approved |
