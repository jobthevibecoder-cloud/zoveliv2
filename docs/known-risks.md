# ZOVELI V2 Known Risks and Persistent Bugs

| ID | Severity | Issue | Status | Resolution gate |
|---|---|---|---|---|
| V2-001 | Blocker | Legal operator entity, registered address and privacy contact not confirmed. | Open | Complete before public launch. |
| V2-002 | Blocker | Supabase Auth callback/redirect allow-list and email templates not fully verified. | Signup verification redirect and password sign-in confirmed by user; password recovery/resend remain untested. | Test password recovery after the email rate limit resets. |
| V2-003 | Blocker | Public catalogue is empty. | Expected | Onboard genuine providers, verify licences and publish approved listings only. |
| V2-004 | Blocker | Transactional booking/checkout and server-side price calculation not implemented. | Open | Edge Function/server action + idempotency + immutable snapshots. |
| V2-005 | Blocker | Payment processing, refunds, payouts, chargebacks and reconciliation not implemented. | Open | Legal model, merchant onboarding, sandbox certification and financial controls. |
| V2-006 | High | Provider portal, provider-role provisioning and moderation not implemented. | Open | Admin-only role grants, supplier isolation and evidence review. |
| V2-007 | High | Retention schedule, processor terms and cross-border transfer register need review. | Open | Complete schedule, agreements and transfer impact assessment. |
| V2-008 | High | Consent banner stores a local preference; persistent consent receipt and withdrawal centre remain unfinished. | Open | Implement before analytics or non-essential trackers. |
| V2-009 | High | Browser E2E, accessibility, mobile and live-auth test suite not yet run. | Preview build and route smoke tests passed; signed-in browser test still pending. | Run authenticated browser, mobile, keyboard and accessibility coverage before launch. |
| V2-010 | Medium | Listing images are illustrative placeholders; no real provider media. | Open | Add licensed provider media and moderation. |
| V2-011 | Medium | Supabase leaked-password protection is disabled. | Open | Enable Auth leaked-password protection in Supabase and test password rejection. |
| V2-012 | Medium | Shared header showed signed-out links while member page had an authenticated user. | Fix is in PR #1; preview deployment READY and route smoke tests passed. | User must verify signed-in header, route changes and sign-out in a real preview browser session. |

## Bug-report standard
Record environment, reproduction, expected/actual result, request ID and redacted logs, owner, severity, regression test and verified fix. Re-read this file on every resumed work session.
| V2-013 | High | Provider application workflow requires an initial trusted administrator, but user_roles currently contains no admin role. | Application intake and admin review preview built; no admin assigned. | User must explicitly identify the first admin account before role grant and admin review testing. |
| V2-014 | High | Provider application approval does not yet provision provider membership or listing access. | Deliberately deferred from first intake phase. | Build audited provider provisioning after two-account application/review E2E tests. |
