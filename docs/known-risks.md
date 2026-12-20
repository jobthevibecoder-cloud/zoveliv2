# ZOVELI V2 Known Risks and Persistent Bugs

| ID | Severity | Issue | Status | Resolution gate |
|---|---|---|---|---|
| V2-001 | Blocker | Legal operator entity, registered address and privacy contact not confirmed. | Open | Complete before public launch. |
| V2-002 | Blocker | Supabase Auth callback/redirect allow-list and email templates not fully verified. | Signup verification redirect and password sign-in confirmed by user; password recovery/resend remain untested. | Test password recovery after the email rate limit resets. |
| V2-003 | Blocker | Public catalogue has no published genuine provider listings. | One provider listing is pending review; no listing is published. | Complete provider verification and admin listing moderation; publish only after evidence review. |
| V2-004 | Blocker | Transactional booking/checkout and server-side price calculation not implemented. | Open | Edge Function/server action + idempotency + immutable snapshots. |
| V2-005 | Blocker | Payment processing, refunds, payouts, chargebacks and reconciliation not implemented. | Open | Legal model, merchant onboarding, sandbox certification and financial controls. |
| V2-006 | High | Provider portal and listing workflow have not completed authenticated, multi-account testing. | Provisioning, provider profile and draft listing features implemented on preview; provider verification and admin listing moderation remain separate. | User browser acceptance plus two-account RLS isolation tests before merge; then implement admin listing moderation. |
| V2-007 | High | Retention schedule, processor terms and cross-border transfer register need review. | Open | Complete schedule, agreements and transfer impact assessment. |
| V2-008 | High | Consent banner stores a local preference; persistent consent receipt and withdrawal centre remain unfinished. | Open | Implement before analytics or non-essential trackers. |
| V2-009 | High | Browser E2E, accessibility, mobile and live-auth test suite not yet run. | Preview build and route smoke tests passed; signed-in browser test still pending. | Run authenticated browser, mobile, keyboard and accessibility coverage before launch. |
| V2-010 | Medium | Listing images are illustrative placeholders; no real provider media. | Open | Add licensed provider media and moderation. |
| V2-011 | Medium | Supabase leaked-password protection is disabled. | Open | Enable Auth leaked-password protection in Supabase and test password rejection. |
| V2-012 | Medium | Shared header showed signed-out links while member page had an authenticated user. | Closed: user confirmed preview navigation/session fix; PR #1 is merged and production deployment is READY. | Reopen only if a regression is reported. |

## Bug-report standard
Record environment, reproduction, expected/actual result, request ID and redacted logs, owner, severity, regression test and verified fix. Re-read this file on every resumed work session.
| V2-013 | High | Provider application workflow requires an initial trusted administrator, but user_roles currently contains no admin role. | Closed: user's existing account was explicitly designated and the admin role is verified in the dedicated V2 project. | Reopen only if admin access stops working or is revoked. |
| V2-014 | High | Provider application approval does not yet provision provider membership or listing access. | Implemented on `feat/provider-onboarding-portal`: audited atomic activation RPC, owner membership, provider role, and draft workspace. Awaiting user browser test. | Verify approved application activation and idempotency; two-account negative tests before merge. |
