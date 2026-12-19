# ZOVELI V2 Known Risks and Persistent Bugs

| ID | Severity | Issue | Status | Resolution gate |
|---|---|---|---|---|
| V2-001 | Blocker | Legal operator entity, registered address and privacy contact not confirmed. | Open | Complete before public launch. |
| V2-002 | Blocker | Supabase Auth callback/redirect allow-list and email templates not confirmed. | Open | Configure preview/production URLs and test verification/recovery end-to-end. |
| V2-003 | Blocker | Public catalogue is empty. | Expected | Onboard genuine providers, verify licences and publish approved listings only. |
| V2-004 | Blocker | Transactional booking/checkout and server-side price calculation not implemented. | Open | Edge Function/server action + idempotency + immutable snapshots. |
| V2-005 | Blocker | Payment processing, refunds, payouts, chargebacks and reconciliation not implemented. | Open | Legal model, merchant onboarding, sandbox certification and financial controls. |
| V2-006 | High | Provider portal, provider-role provisioning and moderation not implemented. | Open | Admin-only role grants, supplier isolation and evidence review. |
| V2-007 | High | Retention schedule, processor terms and cross-border transfer register need review. | Open | Complete schedule, agreements and transfer impact assessment. |
| V2-008 | High | Consent banner stores a local preference; persistent consent receipt and withdrawal centre remain unfinished. | Open | Implement before analytics or non-essential trackers. |
| V2-009 | High | Browser E2E, accessibility, mobile and live-auth test suite not yet run. | Open | Run after deployment and redirect setup. |
| V2-010 | Medium | Listing images are illustrative placeholders; no real provider media. | Open | Add licensed provider media and moderation. |

## Bug-report standard
Record environment, reproduction, expected/actual result, request ID and redacted logs, owner, severity, regression test and verified fix. Re-read this file on every resumed work session.
