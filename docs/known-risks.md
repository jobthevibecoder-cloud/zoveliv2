# ZOVELI V2 Known Risks and Persistent Bugs

| ID | Severity | Issue | Status | Resolution gate |
|---|---|---|---|---|
| V2-001 | Blocker | Legal operator entity, registered address and privacy contact not confirmed. | Open | Complete before public launch. |
| V2-002 | Blocker | Supabase Auth callback/redirect allow-list and email templates not fully verified. | Signup verification redirect and password sign-in confirmed by user; password recovery/resend remain untested. | Test password recovery after the email rate limit resets. |
| V2-003 | Blocker | Public catalogue has no published genuine provider listings. | The genuine `mutitika food flow` listing was returned for changes by the user; it remains unpublished. Provider trust and verification are on preview, not yet user-tested. | Complete provider evidence review and listing moderation; publish only after provider verification. |
| V2-004 | Blocker | Transactional booking/checkout and server-side price calculation not implemented. | Open | Edge Function/server action + idempotency + immutable snapshots. |
| V2-005 | Blocker | Payment processing, refunds, payouts, chargebacks and reconciliation not implemented. | Open | Legal model, merchant onboarding, sandbox certification and financial controls. |
| V2-006 | High | Provider portal and listing workflow need independent cross-provider RLS testing. | User confirmed approved application activation, provider dashboard access and listing submission end-to-end; PR #3 merged. | Complete two-account RLS isolation tests before public provider rollout. |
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

| V2-015 | High | Provider verification and trust workflows have not yet passed authenticated browser acceptance. | Implemented on `feat/provider-trust-safety`: private evidence upload, admin document review, verification decisions, duplicate detection, inspections, reports, compliance, appeals and public trust badges. `kwa mato` remains unverified. | Test evidence upload, accept/reject documents, verify, expiry, appeal and provider-facing status before merge. |

| V2-016 | High | Listing moderation UI has not yet received authenticated user acceptance. | Closed for initial workflow: user confirmed Request changes saved the message and moved the listing into decision history; PR #4 merged. Reject/publish remain untested. | Reopen if a moderation regression is reported; test reject and verified publish before public launch. |

| V2-017 | High | Evidence uploads and provider reports need signed-in browser and privacy-retention validation. | Private Storage bucket, short-lived admin signed URLs, owner-scoped RLS and report rate limit are implemented. | Test upload/read separation with two accounts; define document retention and deletion process before launch. |

| V2-018 | Medium | Uploaded evidence files are not malware-scanned and no automated retention/deletion policy is defined. | Files are private and only admins receive short-lived signed previews; accepted MIME types and 10 MB size limits are enforced. | Add malware scanning and a documented retention/deletion schedule before broad provider onboarding. |
