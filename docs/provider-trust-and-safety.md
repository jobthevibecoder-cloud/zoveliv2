# Provider Trust & Safety System

## Scope
This system separates three independent gates:
1. **Provider verification** — whether the business and its representative have been reviewed.
2. **Listing moderation** — whether an individual listing may appear in public discovery.
3. **Provider compliance** — whether the provider continues to meet operating requirements.

A verified provider does not automatically publish listings. Every listing still goes through the existing admin moderation RPC. A compliance restriction, suspension or expired verification removes the public trust badge and hides published listings where required.

## Provider workflow
1. An owner/manager completes the business and representative profile.
2. The provider uploads representative identity evidence and at least one business proof document (registration, operating permit or proof of address). A non-owner representative must also upload an authorization letter.
3. Files are uploaded to the private \`provider-verification\` Storage bucket. Accepted types: PDF, JPEG, PNG and WEBP; maximum 10 MB per file.
4. The server registers file metadata through an authenticated RPC, then creates a versioned verification submission.
5. Admins review each document individually. Rejected documents require a reason.
6. Admins can verify for 30–1095 days, request information, reject or suspend. Verification requires all submitted evidence to be accepted and unexpired.
7. Providers can resubmit after a request for information/rejection and can appeal a rejection. Only one active appeal per submission is allowed.

## Admin operations
Admin route: \`/admin/trust\`
- Verification queue with signed, short-lived evidence preview links.
- Duplicate flags based on normalized legal name, registration number, contact email and phone. These are review prompts, not automatic rejections.
- Inspections: remote, onsite and follow-up; record results, findings, corrective actions and next review.
- Customer reports: misleading listing, closed business, wrong location, safety/hygiene, fraud/impersonation, harassment and other.
- Compliance events and actions: clear, watch, review-required, restricted or suspended.
- Appeals, provider reinstatement and audit history.
- Daily expiry sweep at 03:00 UTC using pg_cron. Admins can also run a manual sweep.

## Customer-facing trust
- Only verified providers with a currently valid public trust record receive a public badge.
- Badge links to \`/business-trust/[providerId]\`, which displays verification date, validity and last inspection date.
- Private identity documents, representative details and contact data are never shown on the trust profile.
- Signed-in customers can report a provider from \`/report-provider?providerId=...\`. A customer can submit at most five reports per provider in a rolling 24-hour period.

## Security
- RLS is enabled on all trust tables.
- Sensitive document storage is private; object paths are scoped to provider ID and uploading user ID.
- Document metadata, verification submissions, reports and appeals are written through validated RPCs, not direct client inserts.
- Private SECURITY DEFINER functions use an empty search_path and explicitly validate auth.uid() and the trusted admin role.
- Provider members cannot update verification or compliance columns. Their profile updates remain limited to existing profile columns.
- Anonymous users can read only the minimal public provider fields and active trust badge records.
- Every material decision writes an audit event.
- Payments, bookings and payouts remain disabled.

## Operational notes and limitations
- Verification evidence review is an administrative process; duplicate matching is a signal and must not be treated as proof of fraud.
- Licence requirements vary by location and business type. Admins must apply the relevant local requirements rather than assuming one universal permit.
- The expiry job runs daily; the admin dashboard also exposes a manual compliance sweep.
- Signed evidence preview URLs expire after five minutes.
- The first live provider \`kwa mato\` remains unverified until its owner submits genuine documents and an administrator reviews them. No test documents or trust badges have been fabricated.
- Two-account RLS isolation, signed-in browser upload, signed evidence preview, document review, appeals and customer report submission still require user acceptance/E2E testing.
