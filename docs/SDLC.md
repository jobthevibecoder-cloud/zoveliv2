# ZOVELI V2 — Software Development Life Cycle

Version 1.0 · 19 December 2026

## 1. Model
Use a risk-driven iterative SDLC that integrates product discovery, architecture, privacy, security, verification and operations. Adapt NIST SSDF 1.1 into each delivery cycle and use OWASP ASVS 5.0 for application security verification. Each vertical slice passes the same gates; this is not a waterfall process.

## 2. Lifecycle gates
### A — Discover and define
Record the user problem, business outcome, success measure, non-goals, market, user group, data categories, threat/abuse cases and acceptance criteria. Identify applicable countries based on operator establishment, user location, provider location, transaction and data processing. Screen DPIA need for high-risk processing, sensitive data, precise location, children, profiling or large-scale monitoring.

### B — Architecture and design
Define domain owner, UI/server/database/storage contracts, data model, RLS, ownership, external processors, error states, idempotency, audit evidence and rollout plan. Create ADRs for material technology, authentication, payment, marketplace, data location and vendor decisions. Threat-model auth, role escalation, tenant isolation, data leakage, payment replay and failure modes. Define responsive and accessibility requirements before implementation.

### C — Build
Implement server-side domain rules before convenience UI. Validate all untrusted input on the server. Use parameterised database access. Default deny and least privilege. Enable RLS on every exposed table. Version migrations and review them before apply; use expand/contract for deployed schema changes. Never commit secrets or production personal-data dumps. Add a regression test for every defect.

### D — Verify
Run format/lint, strict TypeScript, unit, integration, migration, RLS/role isolation, browser E2E, accessibility, responsive, secret scanning, dependency audit and production build checks. Critical journeys include discovery, signup/verification, sign-in, reset, profile, saved places, itinerary, support, privacy request, provider onboarding, quote, checkout, duplicate/failed payment, cancellation/refund, review and moderation. Target OWASP ASVS 5.0 Level 2 for authenticated workflows; require stronger review for payments/admin.

### E — Release
Require green CI, no unresolved critical/high vulnerabilities, correct environment configuration, verified auth redirect URLs, tested migrations, backup/restore, privacy notice, terms, cookie notice, provider contract, refund/cancellation terms, support contact and market legal signoff. Test payment sandbox/reconciliation before real mode. Deploy preview first; production promotion is a separate approval gate with rollback plan.

### F — Operate and improve
Monitor availability, latency, auth denials, payment reconciliation, support and security signals. Record incidents, near misses, privacy requests and root cause. Patch dependencies, rotate secrets, test backups and update processor/legal registers. Use feedback to drive the next discovery cycle.

## 3. Definition of Ready
Problem/user, acceptance criteria, market, domain owner, data categories, design, security threat notes, privacy/DPIA screening, test plan, external dependency and rollback impact must be recorded.

## 4. Definition of Done
Acceptance criteria met; code reviewed; success/invalid/unauthenticated/unauthorised/cross-tenant/failure tests pass; RLS/migrations/types updated; mobile/tablet/desktop and keyboard/accessibility checked; no leaked PII/secrets; docs/runbooks updated; preview deployed and verified; progress.md updated with test evidence, open risks and next action.

## 5. Change classes
| Level | Example | Required controls |
|---|---|---|
| Low | text/style | CI, visual and accessibility smoke |
| Medium | discovery/profile/itinerary | unit, integration, browser and RLS tests |
| High | roles, uploads, personal data, providers | threat model, negative permissions, security review, audit |
| Critical | auth, payment, refunds, secrets, isolation migration | independent review, staging drill, replay/idempotency, rollback and signoff |

## 6. Delivery controls
Protected main branch; short-lived feat/fix/security/docs branches; PR review; CI required; preview per PR; production from protected main only. Database migrations apply to staging and are verified before production. Exceptions need risk, compensating controls, owner, expiry and approval; they cannot waive mandatory law, secret handling, tenant isolation or confirmed-payment verification.

## 7. Reference standards
NIST SP 800-218 SSDF: https://csrc.nist.gov/pubs/sp/800/218/final
OWASP ASVS 5.0: https://asvs.owasp.org/
OWASP SAMM: https://owaspsamm.org/
