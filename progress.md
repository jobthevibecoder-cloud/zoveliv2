# ZOVELI V2 — Progress Log

Last updated: 20 December 2026. Read this file at the start of every ZOVELI task and update it before ending.

## Identity and infrastructure
- ZOVELI V2 only. Never mix with legacy jobthevibcoder-cloud/zoveli repo, deployment or data.
- Vercel project: zoveliv2 (prj_rLF6na8NYTamzfhOghE2l7YNtiOG). Production URL: https://zoveliv2.vercel.app.
- Latest confirmed Git-backed production deployment before this feature branch: dpl_EFJ6VebNDsxbYpr9PwYyRMwWqwNw (READY), alias https://zoveliv2.vercel.app.
- Dedicated Supabase project: ynnddaqxsykfmpvxcuxz (eu-north-1).
- Public GitHub source: https://github.com/jobthevibcoder-cloud/zoveliv2; branch main.

## Product and stack
- Next.js App Router, React, TypeScript, pnpm, Supabase Auth/Postgres/RLS/Storage.
- Global tourism discovery and planning ambition; food is first vertical.
- No fake listings/providers/reviews. Catalogue is intentionally empty until real supply is onboarded.
- Payments, checkout and payouts stay disabled until complete transactional/legal/security workflows exist.

## Implemented
- Responsive homepage/catalogue, provider information, auth signup/signin/callback/signout/password reset, member area.
- Privacy, terms, cookies, provider terms and cancellations pages.
- Saved places, itineraries, support and privacy request intake.
- Docs: SDLC, architecture, engineering rules, compliance register, privacy data map, known risks and user/agent guides.
- Supabase: 16 RLS-enabled tables, private role/member helpers, scoped listing-media storage policies.

## GitHub source-of-truth
- Full source/config/docs committed on main. Initial source commit: 23e6311860a31cf87301423a1a2b1a1d1f20518a.
- Connection-verification commit: 0b7276446c52915bc02db257125487d9cea0510b.
- Tree verification: 75 blobs; all app/docs/config files, progress.md and lockfile restore assets present; no bootstrap .gitkeep or temporary upload files.
- Original pnpm-lock.yaml preserved losslessly as 32 ordered gzip/base64 parts in pnpm-lock-parts/. Rebuild using bash scripts/restore-lockfile.sh.
- Restore verification passed from a fresh public GitHub clone: exact 133,014 bytes; SHA-256 9e96333c4bff16188a2f6301de48e5a3aa7302cdd3328544a355713ffdf94846.
- User explicitly wants the GitHub repository PUBLIC. Never commit real environment values/secrets.

## Vercel Git integration — verified
- User confirmed the existing Vercel project Settings > Git connection on 19 December 2026.
- Vercel's Git deployment context confirms zoveliv2 is linked to GitHub repository jobthevibecoder-cloud/zoveliv2 (GitHub provider).
- Existing Vercel project remains the target; no duplicate project created. Legacy projects zoveli-web and zoveli-backend remain linked only to legacy repo zoveli.
- A new progress.md commit 0b7276446c52915bc02db257125487d9cea0510b on main automatically triggered production deployment dpl_JDtWQSBR2sWRgZy5DV5YF6kEp8cC.
- Build metadata confirms source=git, repo jobthevibecoder-cloud/zoveliv2, branch main, commit 0b72764. Build logs confirm Vercel cloned that GitHub repo, restored the original lockfile, ran pnpm install --frozen-lockfile and completed the Next.js build.
- Git-backed deployment reached READY and received production alias https://zoveliv2.vercel.app. This verifies the initial GitHub-to-Vercel automatic deployment path.
- Environment variables remain in Vercel only: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, ENABLE_EXPERIMENTAL_COREPACK. Never copy values into GitHub.

## Secrets and environment
- No service-role key is configured. .env.example has placeholders only; .gitignore excludes real .env* except .env.example.
- Vercel install command: bash scripts/restore-lockfile.sh && pnpm install --frozen-lockfile.

## Verification and blockers
- Source workspace pnpm typecheck, lint and build passed before transfer. Git-backed production build is READY; production / and /api/health both returned HTTP 200 after deployment.
- Supabase Auth E2E needs Site URL/redirect allow-list (include /auth/callback) and email delivery. Two-user RLS/E2E, mobile/accessibility coverage remain.
- Legal pages are pre-launch drafts; counsel and operating-entity/market sign-off required.

## Remaining product work
1. Configure Supabase Auth redirects/email and test signup/login/reset.
2. Test RLS isolation and role escalation; add browser E2E, mobile, keyboard and accessibility evidence.
3. Complete provider onboarding/verification/moderation and transactional booking/pricing/payment/refund/reconciliation before enabling money flows.
4. Obtain counsel review and market launch approval.

## Production signup verification issue — 19 December 2026
- User successfully reached the public production site through Cloudflare One Client and submitted signup; Supabase delivered the confirmation email.
- User reports the confirmation link redirects to localhost and fails to connect.
- Inspected `src/components/auth-panel.tsx`: signup passes `emailRedirectTo: window.location.origin + "/auth/callback?next=/member"`, so the deployed browser should request the production origin when signup is performed on the production domain.
- Inspected `src/app/auth/callback/route.ts`: callback exchanges the code and redirects to a safe relative path using the incoming request origin; no hard-coded localhost found in this route.
- Root cause was the Supabase verification email redirecting to `http://localhost:3000`. User corrected the Supabase Auth URL configuration; the confirmation link now works and user successfully completed password sign-in.

## Auth navigation and profile settings — 19 December 2026
- User confirmed production password sign-in succeeds and the member page survives a full refresh. Email resend/reset testing was rate-limited by Supabase's built-in email quota.
- Screenshot showed the member page greeting the signed-in user and offering Sign out, while the shared header still displayed Sign in / Join ZOVELI. Root cause: the root layout hard-coded the logged-out header and never subscribed to auth-state changes; this was not evidence of a lost Supabase session.
- Feature branch: feat/session-aware-navigation-profile-settings, based on main commit 0aae0ebefad2323c293466e8362ca9de88e8e912. PR #1 remains open; production has not been changed by this branch.
- Added an auth-aware site header: a server component reads the verified initial user with Supabase getUser inside a Suspense boundary; the client header tracks INITIAL_SESSION, SIGNED_IN, SIGNED_OUT and token changes through onAuthStateChange.
- Updated proxy.ts to forward response headers returned with Supabase cookie refreshes, in addition to updating request and response cookies.
- Added an authenticated profile display-name editor. It validates 2–80 characters server-side and updates only the signed-in user's profiles row. Existing profiles SELECT/UPDATE RLS policies bind access to auth.uid(); no schema migration, privileged key or broad policy was added.
- Supabase database check: public profiles has one row; listings, saved_places, itineraries and itinerary_items have zero rows. Catalogue remains intentionally empty until real providers are onboarded.
- Supabase Security Advisor reports leaked-password protection is disabled. This dashboard-level setting remains open for user configuration.
- The first preview build found an untyped auth callback; the second found the root-layout cookie lookup outside Suspense. Both were corrected in the next commits.
- Preview deployment dpl_AkmhRLwrzqhpw6GHUD2r5JnuZJM7 reached READY on commit 4481dc10f54ef4b353588e3e0f7b960a55cc30df. Preview: https://zoveliv2-hv9qm8bcx-jobs-projects-b063fe64.vercel.app.
- The final build passed compilation, TypeScript, page-data collection and generation of all 16 static pages. Route smoke tests returned HTTP 200 for /, /api/health, /sign-in, /member and /cancellations; /cancellations was served from prerender cache.
- The preview fetch did not carry the user's authenticated browser cookies, so it does not prove the signed-in header or profile editor in an actual browser session. User verification remains necessary.
- No production rollout is claimed. Next action: user tests password sign-in in the preview, navigation among Discover/My days/For providers, sign-out, and profile display-name save; then review/merge and verify production.

## Itinerary date and editing — 19 December 2026
- Added an optional service-date field to My days creation and persisted it to the existing itineraries.service_date column.
- Added per-itinerary editing for title and date. Server actions validate UUIDs, normalize and bound titles, validate real ISO calendar dates, require a verified signed-in user, and filter updates by itinerary id and current user's id. Existing RLS stays enabled.
- No schema migration and no production database writes were made. Catalogue remains empty until genuine providers are onboarded.
- Preview deployment dpl_8BuLLTBrjqrawmvfUXSTJeTqWNDD reached READY on commit 3a5d03dcb871baf415b4660562268b9b60ee02ff. Preview URL: https://zoveliv2-8wzux3bjn-jobs-projects-b063fe64.vercel.app.
- Build passed compilation, TypeScript, page-data collection and route generation. Smoke tests returned HTTP 200 for /, /api/health, /sign-in, /member and /cancellations.
- Authenticated browser interactions (header navigation, profile saving, itinerary create/edit persistence) still require user verification. The smoke fetch did not include the user's authenticated browser cookies.
- PR #1 remains open; main and production are unchanged. Next step is user preview testing, then review/merge only after confirmation.

## User preview acceptance — 19 December 2026
- User tested the latest feature preview after signing in and explicitly confirmed the previously reported navigation/session issue is fixed ("yup its fixed").
- This is user-confirmed browser verification of session persistence/navigation; no claim is made yet about independent RLS isolation, profile update edge cases or production rollout.
- Next release step: inspect the complete feature-branch diff and checks, create/confirm the PR against main, merge only after review, then verify the Git-backed production deployment. After release, prioritize provider onboarding and a controlled real-listing catalogue workflow; keep payments disabled.

## Account release — 19 December 2026
- PR #1 (session-aware navigation, profile settings and dated itineraries) was reviewed and squash-merged to main.
- Merge commit: 6d1fb76e416e2585f8b31330396424378b647992.
- Git-backed Vercel production deployment dpl_7x3SQZFxbSbTteLmYdRf7aff9jEg reached READY and received the production alias https://zoveliv2.vercel.app.
- User had already confirmed the session-aware navigation fix in the preview. Production route smoke tests still to be completed after this release.

## Provider application milestone — 19 December 2026
- New feature branch: feat/provider-application-review. PR #2 opened against main; preview deployment dpl_8GzR97aW3Ts8VYe83263SexRUghw reached READY on commit 6bd0418ef8332893b133d9362d98f3b0a2a590ce.
- Added a provider application intake page, applicant status page, and admin-only review queue. Provider landing page now links to application flow.
- Added Supabase migration create_provider_applications. Table is RLS-enabled; applicants can insert only their own pending application after accepting provider terms and can read only their own rows. Only trusted admin role can review/update status.
- Application form collects initial business contact information only. No identity documents, bank details, government IDs, listing publication, provider membership, bookings or payouts are included.
- Migration applied to Supabase project ynnddaqxsykfmpvxcuxz and verified; RLS policies and indexes confirmed. No applicant data has been inserted.
- Preview smoke checks rendered /, /api/health, /for-providers, /provider/apply and /admin/provider-applications. Build passed after wrapping authenticated routes in Suspense.
- Authenticated application submission and admin review remain untested. The current user_roles table has one traveller role and zero admin roles; do not grant elevated access without the user explicitly identifying the first administrator.
- Next steps: designate initial admin, test applicant submission/status and admin review with two accounts, then proceed to provider profile provisioning and listing management. Keep payments disabled.

## Provider application preview branch — 19 December 2026
- PR #2: https://github.com/jobthevibcoder-cloud/zoveliv2/pull/2, branch feat/provider-application-review.
- Added a Supabase RLS-protected provider_applications table and application submission/status flow; admin-only queue can review and set needs_information, approved or rejected.
- The schema migration is tracked at supabase/migrations/20261219170000_create_provider_applications.sql and was applied to the dedicated V2 Supabase project.
- Preview build dpl_8GzR97aW3Ts8VYe83263SexRUghw reached READY on commit 6bd0418ef8332893b133d9362d98f3b0a2a590ce after authenticated pages were wrapped in Suspense.
- Smoke routes: /, /api/health, /for-providers, /provider/apply and /admin/provider-applications.
- No provider applications have been submitted; no admin role exists yet. Do not elevate a user until the owner explicitly identifies the first administrator.
- Authenticated submission and admin moderation remain pending two-account browser testing.

## Provider application security refinement — 19 December 2026
- Added and applied `tighten_provider_application_insert_policy`; applicant inserts must have `review_message IS NULL` and `reviewed_at IS NULL`, preventing applicant-supplied reviewer metadata.
- Verified the live INSERT policy via `pg_policies`; the two provider-application migrations are present in Supabase migration history.
- Latest preview deployment dpl_6HyGt2acX3xwLSCaDsTGhpgndf2T is READY on commit 98a9abcefbf53763bdd6e52eb1d2a3545edb8e9b. Build passed compile, TypeScript, and generation of all 18 pages.
- Latest preview smoke checks rendered /, /api/health, /for-providers, /provider/apply and /admin/provider-applications.
- PR #2 is mergeable and 8 commits ahead of main, 0 behind. Authenticated submission/review testing is still pending.
- Supabase currently has one traveller role and no admin role. The owner must explicitly designate the initial admin before the review queue can be used.

## Admin review responsiveness fix — 19 December 2026
- User reported that Save review decision appeared unresponsive. Inspected the actual server action and queried the live application row.
- The database confirmed the action had in fact executed: application "kwa mato" was updated to `needs_information` with the applicant-facing review message persisted. The UI lacked pending/success/error feedback, making a successful save look like a dead button; the screenshot's earlier REJECTED label was stale relative to the latest database row.
- Updated review action to return structured success/error state instead of throwing generic errors; added a client review form with a disabled "Saving decision…" state, visible result message, and refresh after success.
- Added `reviewed_by` FK to auth.users and changed review timestamps to be recorded for every decision, including requests for more information.
- Migration `add_provider_application_review_audit` applied and verified; reviewed_by column exists in the live database.
- Latest preview deployment dpl_2iCiVismXeUW4XaGg7KdAsTpQa6c is READY on commit 281b4f8ed39b2fd3f26d70ade9f86105c8b56721. Build passed compilation, TypeScript and all 18 page-generation steps.
- User browser verification of the new pending/success/error feedback is still required. PR #2 remains open; production unchanged.
- Follow-up: aligned the committed review-audit migration filename to the exact version recorded by Supabase migration history (`20261219172340`) to prevent a duplicate migration being detected on future deploys.

## Provider review acceptance and release — 19 December 2026
- User designated their existing authenticated account as the initial ZOVELI V2 administrator; verified the account's `admin` role in the dedicated Supabase project. This supersedes the earlier notes saying no admin had been assigned.
- User tested provider application submission and administrator review, including saving a decision, and explicitly confirmed: "works end to end".
- Fixed the review form's missing feedback: it now disables the submit button while pending, shows success/error feedback, and refreshes the admin queue after success.
- Review action verifies the authenticated admin role server-side, validates decision and application UUID, saves status/message, and records `reviewed_at` and `reviewed_by`. The live audit column exists in Supabase.
- Supabase migrations for provider applications, insert-policy tightening, and review audit are applied to project `ynnddaqxsykfmpvxcuxz`. Applicant RLS is scoped to own rows; only admins can review.
- PR #2 (`Provider applications and admin review workflow`) was reviewed and squash-merged into main. Merge commit: `e226649b3728b2447b891101b2fc531c08da2283`.
- Vercel automatically started production deployment `dpl_DeMr3jcPWWSRkmhnBqHHYbJkWaQM` from the merge commit; deployment verification is pending. The current production alias must not be considered updated until Vercel reports READY.
- Provider application approval does not automatically create provider membership or publish listings. Next product milestone: audited provider account provisioning and provider profile/listing management. Keep bookings/payments/payouts disabled until their complete workflows and controls exist.
- Outstanding quality work: independent two-account RLS isolation tests, broader browser/mobile/accessibility tests, production route smoke tests after deployment, and legal/operating-market review.

## Provider provisioning and workspace preview — 19 December 2026
- Recovered the GitHub 404 by using the canonical repository owner returned by GitHub itself: `jobthevibecoder-cloud/zoveliv2`. Earlier requests used a misspelled owner slug; no repository outage or project change was required.
- Feature branch: `feat/provider-onboarding-portal`, based on production main commit `a89b4f485db602ce08eb4f4c676dae66436130e4`.
- Added migrations `20261219175341_provider_provisioning_and_workspace`, `20261219175646_tighten_provider_listing_country_policies`, and `20261219175848_allow_provider_unpublish_for_review` to the dedicated Supabase V2 project.
- Database activation is atomic and idempotent. The admin-only transaction requires the application status to be `approved`, locks the application row, creates the provider with status `draft`, creates an `owner` membership, grants the applicant the trusted `provider` role, links the application to the provider, records provisioning actor/time and writes an audit event. Repeated activation returns the same provider ID.
- Provisioning is exposed through a SECURITY INVOKER public RPC wrapper; the private SECURITY DEFINER implementation verifies the authenticated admin directly and uses an empty search_path. Execute is revoked from PUBLIC/anon and granted to authenticated only.
- Added `private.can_manage_provider` and RLS/column grants for provider profile updates and listing create/edit. Listing policies require owner/manager/admin authorization, matching provider country, non-suspended provider, food vertical, non-demo rows, NULL published_at and status only `draft` or `pending_review`. Provider clients cannot set provider verification, demo state, or publication timestamps.
- Added admin activation control, applicant-facing workspace link/status, provider dashboard, provider profile editor, and food listing draft/resubmission form. Photos/menu data and admin listing publication moderation remain future slices.
- Live schema/policy/grant verification passed. The existing application `kwa mato` is still `needs_information`; no provider, membership or listing records were created. Production data was not changed.
- Vercel preview `dpl_9gRA7xNogKVa6V4yT1YECBLLa5Lz` is READY on branch commit `f4cbfd1ba29c669e68356e8fa8705319c1de2139`. Build compiled and passed TypeScript after fixing a missing Link import. Preview route smoke checks returned page titles for /, /api/health, /for-providers, /provider/apply, /provider and /admin/provider-applications.
- The preview smoke fetch did not carry authenticated browser cookies. Admin activation (with an approved application), provider profile save, listing create/edit, and cross-account ownership denial still require browser/E2E testing. Do not merge to main until user accepts the preview.
- Next action: user tests activation on an approved application, then tests provider profile and listing flows; follow with two-account RLS isolation checks and admin listing moderation. Keep provider verification and public publication separate; payments remain disabled.

## Provider onboarding PR and security check — 19 December 2026
- Opened PR #3: https://github.com/jobthevibecoder-cloud/zoveliv2/pull/3 (7 commits ahead of main, 0 behind; 13 files changed).
- Latest PR preview deployment dpl_DQ9DjHFEcJMDcxi9zNxzd6YuZnQG is READY on branch commit 50d1a063af1eaf3b5c610539df13b6b1771a95e4. Preview URL: https://zoveliv2-exe5ctrtg-jobs-projects-b063fe64.vercel.app.
- Final preview route smoke requests rendered pages for /, /api/health, /for-providers, /provider/apply, /provider and /admin/provider-applications.
- Security negative test invoked the public provisioning RPC without an authenticated JWT identity; the database raised insufficient_privilege and the test passed. Function ACLs also confirm authenticated EXECUTE and no anon EXECUTE.
- RLS/column grant verification confirms provider owner/manager profile update scope and provider listing writes restricted to draft/pending_review, non-demo, unpublished food listings for the matching non-suspended provider. Provider cannot modify verification/status, is_demo or country ownership columns.
- No provider, membership or listing rows created. Existing application `kwa mato` remains `needs_information` with provider_id/provisioned_at/provisioned_by NULL. No activation performed.
- Browser test remains required with an authenticated admin session: approve a genuine/intentional application, activate it, then sign in as the applicant and verify workspace/profile/listing creation/editing. Two-account cross-provider denial is still required.
- PR #3 is not merged; production remains unchanged. Keep business verification and public listing publication as separate admin gates; no payments.

## Provider workspace user acceptance and production release — 20 December 2026
- User explicitly confirmed they approved `kwa mato`, opened the applicant's provider dashboard, and confirmed the provider could create a listing.
- Live Supabase verification after the test:
  - Application `kwa mato` status = `approved`, linked to provider `edc73769-af09-45eb-b582-5dd3d7e46ca2`.
  - Provider business status = `draft` (not yet verified).
  - Applicant has `owner` membership for that provider.
  - Listing `mutitika food flow` status = `pending_review`, `is_demo=false`, `published_at=NULL`.
- This confirms activation + owner membership + provider dashboard + listing submission work end-to-end with a real test provider. No public listing has been published.
- PR #3 reviewed and squash-merged: https://github.com/jobthevibcoder-cloud/zoveliv2/pull/3. Merge commit: `88e1a7906b6aa180f024d0ccaa253785d116c4ff`.
- Vercel production deployment from merge commit `dpl_HxA1FhE4RZWaojZboRDPkLu7kz3R` was BUILDING when checked; do not claim production READY until verified.
- Next slice: admin listing moderation queue with publish/request-changes/reject decisions, audit history and provider-visible review feedback. Public listing discovery must continue to show only admin-approved published listings.

## Admin listing moderation — 20 December 2026
- User approved and activated provider application `kwa mato`; live Supabase confirms the provider workspace and `owner` membership were created.
- User confirmed the provider dashboard is accessible and the provider can create a listing. The genuine non-demo listing `mutitika food flow` is live in Supabase with status `pending_review` and `published_at=NULL`.
- PR #3 merged into main at `88e1a7906b6aa180f024d0ccaa253785d116c4ff`; production deployment `dpl_3puTq9KQrTsYhxnMPWj7BZopnDLc` is READY on main commit `2291edcc5db68310f8e835996727085dffaa2e6e`.
- Began feature branch `feat/admin-listing-moderation` for admin review queue with decisions publish/request-changes/reject, reviewer audit fields, and provider-visible feedback.
- Applied Supabase migration `20261220013017_admin_listing_moderation`. It adds listing review metadata and statuses `needs_changes` / `rejected`, an audit-logged admin-only moderation RPC, and a trigger that clears old reviewer feedback when a provider resubmits after changes.
- Publication is explicitly gated: database RPC rejects publishing unless provider status is `verified` and `verified_at` is set. Current `kwa mato` provider is still `draft`, so its listing cannot be published yet.
- The first preview build exposed a feature-branch base-tree issue (restore-lockfile script missing). Rebuilt the branch from the complete main Git tree; the corrected build now passes. The failed build did not affect production or customer records.
- PR #4 is open and mergeable: https://github.com/jobthevibcoder-cloud/zoveliv2/pull/4 (3 commits ahead of main, 0 behind).
- Latest preview deployment `dpl_APHA6H69oHt4fWe2s556vrmXp7kz` is READY on commit `0e5ab95c7c652ecc7da2465271c5fda5473e9498`. Preview: https://zoveliv2-551y21i3i-jobs-projects-b063fe64.vercel.app.
- Smoke checks rendered /, /api/health, /provider, /admin/provider-applications and /admin/listings. Security tests reject unauthenticated moderation and block publish while the provider remains draft/unverified.
- Next: user tests request-changes or reject on the existing pending listing and confirms the message is visible in the provider dashboard; then add admin provider verification before enabling publication, and run two-account RLS isolation tests.
- Resolved preview build issue: reconstructed the feature branch using the complete main Git tree, retaining package.json, pnpm-lock reconstruction script and all base application files. Latest corrected branch build is READY.
- Preview deployment `dpl_Ecsyq67xJCzjvLE4QJiEQ38FKdg3` READY on commit `8da5198d1ec9b9ac60d55a689da60bc8d57f181f`. URL: https://zoveliv2-qyyo45up9-jobs-projects-b063fe64.vercel.app.
- Smoke checks rendered /, /api/health, /provider, /admin/provider-applications and /admin/listings.
- Supabase security checks passed: unauthenticated moderation RPC rejected; attempted publish with admin identity rejected because linked provider is draft/unverified. Live listing remains `pending_review`, with `published_at=NULL` and no review metadata changed.
- Cross-account RLS isolation and signed-in browser testing of request-changes/reject/provider feedback are still required. Do not publish `mutitika food flow` until provider verification has been separately reviewed and approved.

## Provider trust and safety system — 20 December 2026
- Merged PR #4 (admin listing moderation) after the user tested Request changes and confirmed the saved feedback appeared in decision history. Merge commit: `2888ea7d93e99bc6fd1af7f7b4e422f7a4ba9fef`.
- Created feature branch `feat/provider-trust-safety` for the full trust system.
- Applied Supabase migrations to the dedicated V2 project through `20261220022000_provider_trust_rpc_source_snapshot`: schema/RLS, private evidence registration, duplicate resolution, RPC grants, strict publication gate, cron context fix and a canonical RPC source snapshot generated from the deployed function definitions. All corresponding timestamped migration files are tracked on the feature branch.
- Database includes versioned provider verification, private evidence metadata, duplicate flags, inspections, compliance events, customer reports, appeals, public-safe trust badges, admin review RPCs, and audit events.
- Private Storage bucket `provider-verification` is non-public, accepts PDF/JPEG/PNG/WEBP up to 10 MB per file, and is scoped by provider membership and uploader ID. Admin evidence previews use signed URLs with five-minute expiry.
- Verification requires representative identity evidence plus business registration, operating permit or proof of address. Non-owner representatives also need an authorization letter. Admin must accept all evidence before verifying a business. Verification validity is bounded to 30–1095 days.
- Duplicate detection flags normalized business name, registration number, email and phone matches for human review; it never auto-rejects a provider.
- Added provider workspace verification form with multiple document inputs, status feedback and appeals. Added admin trust route `/admin/trust` for evidence review, verification decisions, duplicate resolution, inspections, reports, compliance events, appeals and reinstatement.
- Added customer report route `/report-provider`, public trust profile `/business-trust/[providerId]`, and verified badge links in discovery. Public trust pages expose no private documents or contact information.
- Daily pg_cron job `zoveli-provider-trust-expiry-sweep` is active at 03:00 UTC. Expiry sweep records document and provider expiry events, removes expired trust badges and hides published listings when provider verification expires. Admin manual sweep is also available.
- Hardening: direct client inserts for verification submissions, document metadata, reports and appeals are revoked; writes use authenticated RPCs. Providers cannot update verification or compliance columns. Anonymous SELECT on providers is limited to public-safe fields. RLS is enabled on all trust tables.
- Security verification: column privilege checks show authenticated providers cannot update verification/compliance status; anon cannot read evidence metadata, customer reports or provider email; anon can read only the public provider name field needed by catalogue. Unauthenticated verification review, report submission and compliance sweep RPC checks were rejected. Supabase security advisor continues to show only the pre-existing leaked-password protection warning.
- Latest Vercel preview `dpl_BSxEzwyh5G76zbUFzjcvnyifnBCC` is READY on commit `c32774143456b61c57f87e38ca1e63fa12142c03`; compilation, TypeScript and generation of all routes passed after the final migration-source and documentation updates.
- Route smoke checks returned HTTP 200 for /, /api/health, /provider, /admin/trust, /report-provider with a provider ID, and the public trust-profile route. These unauthenticated fetches do not replace signed-in browser acceptance.
- Existing provider `kwa mato` remains `draft`, `verification_status=not_submitted`, `compliance_status=clear`. No evidence files, verification submissions, badges or published listings were fabricated. Existing listing `mutitika food flow` remains unpublished and was returned for changes by the user's test.
- Migration source files and operations guide are mirrored into `feat/provider-trust-safety`; canonical function snapshot captures all deployed private implementations and public RPC wrappers. PR #5 is open and mergeable against main: https://github.com/jobthevibecoder-cloud/zoveliv2/pull/5. The trust system remains preview-only; no trust-system production deployment or PR merge has occurred.
- Latest preview URL: https://zoveliv2-bu2gntd6v-jobs-projects-b063fe64.vercel.app.
- Next: user tests the signed-in admin verification queue and provider evidence upload using genuine documents, then we run two-account RLS and authenticated report/appeal tests before merging PR #5. Payments remain disabled.

- Additional hardening: private RPC execute grants now allow authenticated users to reach the public SECURITY INVOKER wrappers, while each private function enforces membership/admin checks. Verified authenticated admin wrappers reach their intended private functions; unauthenticated/non-admin checks are denied.
- Expiry job context fixed: authenticated manual calls require admin, while the scheduled database-owner pg_cron execution has no auth.uid(). Manually executing the expiry function in the no-auth database-owner context returned successfully with zero events created; cron remains scheduled at 03:00 UTC.
- Listing publication gate strengthened: provider must have status and verification_status both verified, a non-null unexpired verification_expires_at, verified_at, and compliance_status clear. A request for more information on an already verified provider removes its trust badge and hides published listings pending re-review.
- Verified current records after tests: provider `kwa mato` remains draft/not_submitted/clear; listing `mutitika food flow` remains unpublished. The test temporarily set listing to pending_review inside a transaction and confirmed publish was rejected for the unverified provider; original listing status was restored.
- Latest PR #5 head was rebuilt as one commit on top of main; compare shows 1 commit ahead, 0 behind, mergeable true. Latest complete code build passed before the final migration filename alignment.


## Provider Trust & Safety merge — 20 December 2026
- PR #5 `feat/provider-trust-safety` was squash-merged into `main`: https://github.com/jobthevibecoder-cloud/zoveliv2/pull/5.
- Merge commit: `592387d1718cb7c52c10afb005a0d23fcc094d95`. GitHub confirmed PR closed/merged. Branch was 11 commits ahead, 0 behind; Vercel status check on head commit succeeded; no GitHub review threads or requested changes were present.
- The Trust & Safety schema and RPC migrations had already been applied to the dedicated V2 Supabase project `ynnddaqxsykfmpvxcuxz`; migration source, UI and operational docs are now merged into main.
- Production Vercel deployment `dpl_DPB72N2wm3qD7CQsnRWJwAZBhxBZ` started from the merge commit and was BUILDING at the time of this update. Do not claim production READY until checked.
- User will arrange a real provider's permission and test the genuine evidence upload and verification workflow. Keep test evidence private; never upload documents without the provider's explicit informed permission.
- Outstanding acceptance: provider upload + resubmission, admin document review and time-bounded verification, trust badge/public profile, report handling, appeals, two-account provider isolation and end-to-end expiry behavior. Existing `kwa mato` remains unverified and `mutitika food flow` remains unpublished unless changed through actual admin review.
- Outstanding launch hardening: malware scanning for uploaded evidence, documented retention/deletion schedule, production monitoring/alerts, abuse and report triage procedures, and privacy/terms wording for identity and business documents. Payments/bookings/payouts remain disabled.


## Demo-data and product completion phase — 20 December 2026
- Started branch `feat/demo-seeded-e2e-and-launch-phases` for isolated synthetic fixtures, end-to-end validation and remaining product phases. Production code, database and deployment remain unchanged by this branch.
- Added `docs/demo-and-launch-roadmap.md` defining six provider personas, listing/traveller/trust/transaction test scenarios, acceptance matrix and launch gates. Added `supabase/demo/README.md` with isolation and synthetic-data rules.
- Re-read the live public schema through Supabase's verbose table inventory. Confirmed the current V2 project has RLS enabled on all listed public tables, explicit `listings.is_demo`, provider trust/application tables, traveller itinerary/support/privacy/consent tables and sandbox payment-attempt table. Existing live data includes one real provider/application/listing and must remain untouched.
- Confirmed there are no Supabase development branches. Creating an isolated branch requires a recurring compute charge; current quote is USD $0.01344/hour (approximately USD $9.81 for 730 hours, before any applicable taxes/usage). No branch has been created and no cost has been incurred. Await explicit user approval before creating it.
- No synthetic Auth users, provider rows, documents, listings, reports, bookings or payments have been inserted. Do not use production project `ynnddaqxsykfmpvxcuxz` for fixtures.
- Business plan search remains a final checklist task; no business-plan file has yet been confirmed in the V2 repository tree.
- Next: obtain explicit approval for isolated Supabase branch cost or use local Supabase tooling; then inspect exact schema constraints, create demo-only accounts/fixtures and executable browser E2E tests. Keep payment processing sandbox-only and do not claim full E2E acceptance until browser tests pass.


## Local zero-recurring-cost environment decision — 20 December 2026
- User selected the local Supabase route instead of a hosted development branch. No hosted branch/project was created and no recurring Supabase branch cost was incurred.
- Added `supabase/demo/LOCAL-ENVIRONMENT.md` with isolation rules, local bootstrap sequence and fixture acceptance requirements.
- Confirmed a significant reproducibility blocker: the V2 repository has no `supabase/config.toml` and its committed migrations do not include a complete baseline for the core schema currently visible in the live V2 database. The committed migrations focus on later provider application, provisioning, moderation and trust features. A clean local reset cannot currently reproduce the live schema.
- No guessed DDL or seed records were inserted. Do not seed production. Next technical prerequisite is a reviewed schema-only baseline export (no rows, auth identities, storage objects or secrets) followed by local reset validation. Then build deterministic Auth/provider/listing/traveller/trust fixtures and browser E2E tests.
- The repository tree search found no obvious business-plan/vision document by filename. Final business-plan retrieval must also search the user's Library and prior files before concluding it is absent.


## Business plan recovered and translated into acceptance criteria — 20 December 2026
- Searched the user's Library and found `ZOVELI_Comprehensive_Business_Plan_2026_2030.pdf` (33 pages), `ZOVELI_Full_Business_Plan_2026.docx` and a related `ZOVELI_Full_Business_Plan_2026.pdf`. The business plan does exist; do not ask the user to re-explain the vision.
- Read the comprehensive plan's product, operating, technology, security, financial and roadmap sections, plus the full plan's executive summary, strategic thesis, vision/mission and values.
- Added `docs/business-plan-acceptance-checklist.md`, translating the vision into testable platform, food, discovery, itinerary, booking/My Day, payments, provider, trust, media/support/maps, privacy/security, go-to-market and phase-gate acceptance criteria.
- Strategic definition: ZOVELI is a Kenya-born tourism/local-experience platform; food is its first complete vertical, not its permanent boundary. Product spine is Discover → Explore → Plan → Pay → My Day → Current Stop → Fulfilment → Completion → My Days. The initial finished product is a dependable controlled food-first journey in one selected destination with genuine verified supply and real journey completion—not a broad feature checklist.
- Reconciliation needed: the 1 October 2026 full plan specifies NestJS/TypeORM, while current V2 is Next.js App Router + Supabase. Keep current V2 architecture for now; the final plan review must decide whether this is an intentional superseding decision or requires an ADR/plan amendment. Do not blindly change the stack.
- Local demo environment still awaits a reviewed schema-only baseline because the repository migrations are not yet a complete clean-install schema. No synthetic fixtures or test accounts have been created; production remains untouched.

## V2 architecture decision and local demo implementation — 20 December 2026
- Owner explicitly confirmed that V2 supersedes the earlier technical implementation plan. Added ADR 0001 at `docs/decisions/0001-v2-architecture-supersedes-legacy-plan.md`: V2 remains Next.js App Router + Supabase + Vercel; the business plan governs product outcomes, not a requirement to recreate the legacy NestJS/TypeORM stack.
- Added `supabase/config.toml` for a local-only Supabase stack (Postgres 17) with local Auth redirect URLs. No hosted branch or recurring service was created.
- Reconstructed a schema-only baseline migration from the live database catalog: `20261219093847_zoveliv2_initial_platform_schema.sql`. It contains core public tables, constraints, indexes, RLS policies and user/profile helpers only; it contains no production rows, Auth users, Storage objects, secrets or environment values.
- Added three historical migration markers for the early hardening migrations whose source files were not present in the repository. Their final helper/policy state is folded into the baseline to keep local migration history aligned with the hosted migration ledger. These markers must remain no-op; do not push reconstructed baseline DDL as a new hosted schema change.
- Added GitHub Actions workflow `.github/workflows/local-supabase-reproducibility.yml` to start isolated Supabase, run `supabase db reset`, run database tests and stop the stack. Added `supabase/tests/database/demo-catalog-isolation.test.sql` to assert RLS on all public tables and prove anon cannot see demo listings while an eligible genuine published listing remains visible.
- The local reset workflow has been committed but has not yet completed a CI run in this record. Treat schema reproducibility as pending until GitHub Actions passes; do not claim a clean reset yet.
- Implemented public food place detail pages at `/places/[slug]` and server-side catalogue search by title/city with sort options. Both public surfaces exclude demo listings; detail pages require a published listing and verified provider. The app build/typecheck is pending CI verification.
- No synthetic Auth users or provider/listing/traveller/trust records have been seeded yet. Production Supabase and Vercel data remain untouched. Payments remain disabled.
- Remaining: verify CI reset and SQL regression tests; resolve any migration errors; implement deterministic local-only fixtures and authenticated browser tests; then continue food discovery, traveller journey and provider operations against the business-plan checklist.

## Local DEMO acceptance phase completed — 20 December 2026
- Recovered the existing ZOVELI business plan and converted its product outcomes into `docs/business-plan-acceptance-checklist.md`. Owner confirmed V2 intentionally supersedes the previous technical implementation plan; recorded in ADR 0001. The product vision and launch gates remain authoritative; the previous NestJS/TypeORM stack is not being recreated.
- Added a local Supabase config and schema-only baseline migration. The baseline is reconstructed from the live catalog and contains no production rows, Auth users, Storage objects, or secrets. Three early migration history markers preserve the existing remote ledger. Do not push the reconstructed baseline as a new hosted migration.
- Fixed a pre-existing trust migration ordering bug: private RPC grants were being applied before the canonical functions existed. The grants now follow the source-snapshot function definitions.
- Added local-only deterministic demo seed script: eight reserved `@demo.zoveli.invalid` Auth identities, six provider personas, application/listing/trust cases, private synthetic PDF evidence, traveller itinerary/support/privacy/consent/review fixtures, and sandbox-only payment metadata. The script requires explicit confirmation, a local service-role key, a local URL at port 54321, and a separate seed secret; it refuses hosted targets.
- Added database RLS regression tests and cross-account acceptance script. Alpha and Bravo test users can read only their own profile, application and private evidence; anonymous discovery cannot see any demo listing.
- Added server-side food catalogue search by title/city and sort order, plus public place detail routes gated by published state, non-demo status and current provider verification. Home and detail routes were verified not to expose synthetic listing/provider content. Next.js streamed not-found responses are tested by response content rather than assuming a 404 status after streaming headers.
- **CI passed** on commit `cdb3fd2150d8310a224ccbe17ee08910b36c52d9`, run `50578391178`: clean local Supabase start, full migration reset, pgTAP tests, local demo seeding (including PDF evidence uploads), cross-account RLS checks, Next production build/typecheck, public homepage smoke test, and demo detail-route not-found/data-isolation smoke test. Local stack stopped successfully after tests.
- Vercel preview build of the app changes completed READY on an earlier feature branch. No production deployment or production Supabase mutation was made. No hosted Supabase branch/project or recurring charge was created.
- PR #13 has been squash-merged into main; production deployment and acceptance details are recorded below.
- Remaining product/launch work is separate from this local acceptance phase: full browser-driven provider/admin/customer trust workflows, complete traveller planning/My Day/offline journey, field verification operations, media/maps/notifications, malware scanning and retention controls, monitoring/incident procedures, and real-supply/market launch gates. Do not treat the local demo fixtures as genuine supply or reviews.

## Production verification, demo-data audit and merge — 20 December 2026
- PR #13 was squash-merged successfully. Merge commit: `8040ee5ddefc20c226bf5120f95d435fd3abce4a`. GitHub confirms the PR is closed and merged; `main` points to this commit.
- Vercel production deployment `dpl_GaVHBGHvGrDkVuMdzjMtBaHVNxA4` reached READY on the merge commit. The production alias `https://zoveliv2.vercel.app` points to the new build.
- Read-only production smoke tests passed for homepage, health endpoint, sign-in/sign-up, member, provider workspace/application, admin application/listing/trust routes, report-provider, public trust profile, legal pages and public place detail behavior. `/api/health` returned status=ok and environment=production.
- The synthetic demo detail route and the real-but-unpublished listing detail route returned the streamed Next.js not-found page and contained no demo or draft listing content. The HTTP status can be 200 because Next.js streams the not-found UI after response headers; acceptance was verified by not-found content and absence of protected data.
- Current production runtime error query (last 30 minutes) returned no errors; current deployment error logs were empty. An earlier 7-day query surfaced Date.now()/Supabase session prerender errors from older deployments, last seen before this deployment; they were not reproduced by the post-deploy route checks.
- Supabase production audit was read-only. One Auth account and one profile exist. The single account holds admin, provider and traveller roles; it has one owner membership. There is one approved provider application for `kwa mato`, but its provisioned provider remains draft, verification not submitted, compliance clear. Its one listing `mutitika food flow` remains draft and `is_demo=false`.
- Production DEMO cleanup: no demo accounts, demo listings, private evidence objects or demo trust records were present (zero counts). No production demo data needed deletion. No user, provider, listing or production data was changed.
- Production transactional state is empty: zero bookings, reviews, saved places, itineraries, support cases, privacy requests or consent receipts. No evidence documents, customer reports, inspections, compliance events or appeals exist.
- Supabase project is ACTIVE_HEALTHY. The only warning from the current Supabase advisor query is leaked-password protection disabled; it should be enabled before broad public account acquisition.
- The production route checks are read-only smoke tests, not signed-in end-to-end acceptance. We did not create a fake production account or test booking/payment. Full authenticated workflows remain for controlled local/test-user acceptance.
- Vercel's PR preview deployment attempt was rate-limited by the free daily deployment quota, but the post-merge production deployment succeeded and is READY. No additional hosted Supabase project/branch or recurring cost was created.
- Remaining business-plan gaps are tracked in `docs/business-plan-acceptance-checklist.md`: itinerary stop planning, booking/payment/My Day/offline journey, fulfilment, field-agent workflow, menus/media/maps/notifications, malware scanning and evidence retention, monitoring/incident response, unit economics and destination launch.

## Food supply, independent verification, discovery and day-planner hardening — 20 December 2026

- PR #14 remains a draft feature branch; no production deployment or production Supabase migration/data mutation has occurred.
- Food catalogue fields now include category, tags, dietary claims, menu summary, opening hours, average visit duration, coordinates, price level and booking requirement. Provider-entered data is explicitly a claim and no longer sets the independent last-confirmed timestamp.
- Added an independent admin food-detail verification record and checklist covering business identity, physical location, menu/dietary claims, operating hours, price accuracy and applicable food-safety requirements. All checks must pass before food details can be marked verified.
- Food verification requires a genuine city/address, price or price level, coordinates, a useful menu summary and all seven days of operating hours. The independent verification timestamp is written only by the protected admin RPC, not by providers.
- Editing material food details invalidates the independent verification and returns a published listing to pending review. Public food details are hidden when provider verification/compliance is no longer current or food-detail verification is older than 180 days.
- Listing publication now requires both current provider verification with clear compliance and current independent food-detail verification. The admin queue displays provider-supplied facts and the independent review panel; publication controls remain disabled until both gates pass.
- Provider food-detail write privileges exclude the independent confirmation timestamp. The verification records are admin-readable only and written through an admin-checked security-definer RPC.
- Local demo fixtures now include clearly labelled synthetic food details and local-only coordinates. The local RLS test exercises a failed publication attempt, an incomplete food checklist, successful synthetic admin verification, demo listing publication, demo traveller visibility and continued anonymous isolation. Demo fixtures remain guarded to local Supabase only.
- Day planner now filters its add-stop choices to currently visible verified food details, permits synthetic stops only for reserved demo identities against localhost/127.0.0.1, checks date-specific opening hours, budgets and total visit/transfer time, supports ordered stops, and creates external Google Maps routes using the chosen travel mode and starting location. Transfer buffers remain user estimates, not live travel ETAs.
- Place details show the date food details were independently checked and are hidden if the food verification is absent or stale. Discovery uses an inner join to exclude listings without currently visible food verification.
- Fixed the first CI build failure: an accidental literal backslash-n in the place-detail file caused a parser error. That source was corrected; unused planner import removed; action cache invalidation now targets the actual /member/day route.
- New migrations: 20261220130000_food_listing_independent_verification.sql and 20261220131500_public_food_verification_gate.sql; added pgTAP privilege tests and expanded local demo RLS acceptance.
- Verification status: the earlier run on commit 8ef5df2ec8f6cbf4f78ff5967855ce2964ed8459 passed migration reset, database tests, demo seeding and cross-account RLS, then failed at the app build because of the literal newline syntax error. Subsequent fixes and migrations have not yet received a successful CI run at the current branch head. Vercel preview deployments are blocked by the free daily deployment limit. Do not merge or deploy until current CI and authenticated local browser acceptance pass.
- Genuine supply remains blocked on actual evidence from the existing kwa mato owner and a real human review/inspection. No real provider was automatically verified, no production data was fabricated, and bookings/payments remain disabled.

## Verification hardening and planner acceptance coverage — 20 December 2026

- Independent food-detail verification now has seven required checks: business identity, physical location, menu/dietary claims, operating hours, price accuracy, typical visit duration and food-safety requirements.
- Verification also requires complete planning data: city/address, coordinates, useful menu summary, all seven days of hours, and a price or price level. The reviewer must record evidence/source notes.
- Food verification is admin-only, independently timestamped, expires after 180 days, and is required by the database publication RPC. Public food facts and place details are hidden when that review is absent or stale.
- Providers cannot update the verification timestamp or delete food-detail rows. Changes to material food fields, listing identity/location/price, or provider identity/contact/location invalidate the food review and return published listings to pending review.
- Added local tests for anonymous hiding of demo and unreviewed food details, local demo traveller access to synthetic food data, admin verification checklist enforcement, publication gate, and verification invalidation after provider listing edits.
- Day planner corrections: only currently visible verified food places are offered for selection; local demo lookups avoid requiring a public provider join; map routes include the first stop when a start location is supplied, use transit mode where selected, count an initial transfer buffer, and warn if a plan crosses midnight. Missing coordinates no longer crash the route calculation.
- Added business-plan checklist updates to distinguish implemented foundations from unfinished launch requirements.
- Latest code is on draft PR #14, head commit  e93f292a51742672b7056615631a139a57f3f685. The last observed CI run was still the earlier run on 8ef5df2ec8f6cbf4f78ff5967855ce2964ed8459, which failed only at the Next build parser error after migrations, pgTAP, demo seed and cross-account RLS had passed. The parser issue was corrected, but no fresh workflow run has been returned for the latest head; Vercel preview is blocked by the free daily deployment limit.
- Do not merge, deploy or mark the PR ready until a current CI run passes, local browser acceptance is performed and the new migrations/RLS tests are verified. Production remains unchanged.

## Public discovery RLS correction — 20 December 2026

- Fresh GitHub Actions run 50590538624 successfully started local Supabase and applied every committed migration, including the food verification and invalidation triggers.
- The database regression stage then caught an anonymous SELECT permission issue: the public food-details policy directly joined the private providers table. This was not a data leak, but it prevented anonymous catalogue reads and failed the regression suite.
- Corrected with private.food_listing_publicly_eligible(uuid), a restricted security-definer predicate that returns only a boolean eligibility result. The public RLS policy now calls this helper; anonymous users still receive no direct SELECT privilege on providers or food verification records.
- Added pgTAP assertions for the restricted helper and absence of anonymous provider-table access. A fresh CI run is required to confirm all database tests, demo seed/RLS acceptance and application build pass.
- Production remains unchanged; no production data or verification state was written.

## Latest CI regression findings — 20 December 2026

- The corrected public eligibility helper passed the full pgTAP suite: 13 database tests passed, and all migrations rebuilt successfully.
- The next stage exposed a demo seed conflict target mismatch: food_listing_details is keyed by listing_id, while the generic seed helper defaulted to id. The local seed now explicitly upserts on listing_id.
- The remaining acceptance sequence (demo seed, cross-account RLS, app build and route smoke tests) must be rerun against the new commit before merge. No production state has been changed.

## Demo RLS test correction — 20 December 2026

- The latest run passed migration reset, all 13 pgTAP tests and local demo seeding. The cross-account script then failed because it attempted to edit an is_demo=true listing using a provider account.
- This was an invalid test assumption, not a reason to weaken the production RLS policy: provider updates are intentionally restricted to is_demo=false listings. Synthetic demo listings must remain immutable to provider accounts.
- Updated the isolated test to use the local-only Supabase service role for the metadata mutation used to exercise the database invalidation trigger. It still verifies that the prior food verification is removed, the confirmation timestamp is cleared and the listing returns to pending review.
- The revised RLS test and application build remain to be rerun. Production remains untouched.

## CI runner rate-limit hardening — 20 December 2026

- The corrected local demo seed completed successfully. The cross-account RLS test was being revised to use the local service role for the isolated database-trigger mutation; demo provider accounts remain unable to edit is_demo=true rows by design.
- A subsequent run stopped before Supabase startup because the setup action's unauthenticated latest CLI release lookup hit GitHub API rate limits. This is infrastructure setup, not an application or migration failure.
- Pinned Supabase CLI to the current v3.7.0 release and supplied the workflow's GitHub token. The cleanup step now runs only if the CLI setup succeeded, avoiding a secondary supabase command not found error.
- A new workflow run is required to verify the revised demo RLS script, app build and public route smoke tests.

## Full local demo and build regression — 20 December 2026

- Run 90 passed: Supabase CLI setup, local stack startup, all migrations, 13 pgTAP tests, local demo fixture seed, and the expanded cross-account RLS acceptance including admin food verification, publication gating and review invalidation.
- The production build compiled successfully but TypeScript rejected the opening-hours value type in the public place detail page. This was a type annotation issue; the opening-hours union is now explicitly typed as either a list of open/close slots or a closed-day marker.
- Run 91 is queued against the corrected type. The public route smoke tests have not yet run because the prior build stopped at type-checking.
- The Supabase CLI workflow now pins v3.7.0 and uses the GitHub token; setup succeeded in run 90.
- Production remains unchanged. No real provider has been verified or published.

## Green local acceptance milestone — 20 December 2026

- Run 93 completed successfully on the current food-discovery/day-planner branch.
- Passed: pinned Supabase CLI setup, isolated local stack startup, clean database rebuild from all committed migrations, 13 pgTAP tests, local-only demo seed, expanded cross-account RLS acceptance, Next.js production build/TypeScript checks, homepage/health/demo-detail HTTP smoke tests, and local stack cleanup.
- The smoke test confirmed that the synthetic demo listing remains absent from anonymous discovery and its public detail route renders not-found.
- This is a green CI/local acceptance result only. A Vercel preview was not created because the free daily deployment quota had been exhausted earlier; no production deployment or production database mutation has occurred.
- Authenticated interactive browser acceptance for the provider workspace, admin review form and traveller day planner remains outstanding. Do not merge until that is performed or explicitly accepted as a documented remaining verification item.

## Nearby discovery and curated editorial collections — 20 December 2026

- Added an opt-in Near me control. The browser requests location only after a user click, rounds coordinates to three decimal places, uses them only in the current search URL, and sorts currently eligible food places by straight-line distance. The UI explicitly distinguishes straight-line distance from road travel time.
- Added admin-managed food collections with title, URL slug, description, display order and draft/published/archived state. Administrators can add/remove only currently eligible real food listings. The database refuses to publish an empty collection.
- Added public collection pages and a homepage collection section. Public collection items are filtered through the same current provider and independent food-verification eligibility predicate; demo and expired/unverified listings cannot appear.
- Added collection RLS, admin-checked RPCs and pgTAP privilege tests. Added an admin operations link to the collection workspace.
- Planner budget labels now correctly describe published starting prices as estimates rather than guaranteed final menu totals.
- The previous full local acceptance run passed all migrations, 13 pgTAP tests, demo RLS acceptance, production build and HTTP smoke tests before these additional proximity/collection changes. A fresh CI run is required for the new collection migration, tests and UI.
- Production remains unchanged. No real provider or food collection has been created or published; real eligible supply is still required.

## Curated collection permissions regression — 20 December 2026

- The full schema reset passed with the new collection tables and RPCs. The new pgTAP suite correctly caught inherited/default table write privileges on food_collections and food_collection_items for anon.
- Explicitly revoked all PUBLIC and anon privileges before granting SELECT to anon/authenticated and INSERT/UPDATE/DELETE only to authenticated; RLS still limits writes to administrators.
- The collection privilege tests must be rerun on the latest migration before considering the collection feature accepted. The application build and smoke tests were skipped because pgTAP stopped the previous run.
- No production data or privileges were changed; this fix is only in the local migration branch.

## Collection page prerender correction — 20 December 2026

- The latest collection-enabled CI run passed Supabase startup, all migrations, the full pgTAP suite (including collection permissions), local demo seeding and cross-account RLS.
- Next compiled successfully and TypeScript passed, but Next.js Cache Components rejected prerendering the authenticated /admin/food-collections page because it reads session/database state. Added connection() to make the admin page request live server data.
- Added the same explicit dynamic connection to the public /food-collections/[slug] route, which also loads request-time database content.
- A fresh build and route smoke test are required against these changes. No production deployment or data mutation has occurred.

## Next.js blocking-route configuration — 20 December 2026

- The collection-enabled run passed all migrations, all pgTAP tests, local demo seeding and cross-account RLS.
- The build still rejected /admin/food-collections even with connection(), because Cache Components requires a blocking route or a Suspense boundary for request-time session/database access.
- Set export const instant = false on the authenticated admin collection page and the public collection detail page, matching Next.js 16's documented blocking-route option. Kept connection() for explicit request-time behavior.
- A fresh build and route smoke run is required for the latest route configuration.

## Latest collection + nearby discovery acceptance — 20 December 2026

- GitHub Actions run 50593266014 completed successfully for commit b3c6685c08f9ccfd393aa32ce3e86bc686a89a87.
- Passed Supabase CLI setup (pinned v3.7.0), isolated local stack startup, clean rebuild of all migrations, all pgTAP database tests including food verification and collection permissions, local demo seed, cross-account RLS acceptance, Next.js production build/TypeScript checks, public homepage/health/demo-detail route smoke tests and full stack cleanup.
- The authenticated food-collection admin route and public collection detail route now opt into blocking request-time rendering with instant=false and connection().
- No current authenticated browser automation has exercised the collection editor, provider form or traveller planner interactions. CI verifies the schema/RPC/RLS and public route rendering, not every interactive form.
- Vercel preview/production deployment has not been made for this exact latest code commit. Earlier preview deployment(s) do not prove the latest source. Production database and real provider records remain untouched.
- PR #14 remains draft pending interactive preview acceptance, final review and explicit merge decision.

## Production schema rollout and preview smoke test — 20 December 2026

- Applied the eight additive food-discovery/day-planner/verification/collection migrations to production project ynnddaqxsykfmpvxcuxz using the Supabase migration workflow. The resulting production migration versions are recorded in Supabase and the corresponding repository migration filenames have been renamed to match those exact versions.
- Production post-migration read-only audit: 1 Auth user, 0 demo Auth users, 0 demo listings, 0 food detail rows, 0 food verification rows, 0 food collections/items, 0 bookings. RLS is enabled on all four new tables and all eight itinerary-planning columns exist.
- Existing production supply was unchanged: provider kwa mato remains draft/not_submitted, listing mutitika food flow remains draft and non-demo. No real provider was verified and no synthetic data was inserted.
- Preview deployment dpl_ACUQBvZ18utc3F2L4hexiKbL6eZr (commit 72c9816) was READY. It contains the same application source as the current branch; the only later commit changes migration filenames to match the production-applied versions.
- Preview smoke tests: homepage 200 with the empty-catalogue state and Near me control; API health 200/ok; anonymous /admin/food-collections and /member/day redirect to sign-in; nonexistent collection and both draft/demo listing detail routes render 404. Homepage did not contain the demo identity or draft listing.
- Vercel refused a new exact-head preview deployment because the free daily deployment API quota (>100 deployments) is exhausted for 24 hours. No paid plan or billing change was made.
- Authenticated interactive browser acceptance remains outstanding. PR #14 stays draft and has not been merged; production app deployment has not been changed.

## Exact production-migration filename CI confirmation — 20 December 2026

- After renaming all eight migration files to the exact versions recorded by the production Supabase migration history, GitHub Actions run 50593848258 passed on commit 2f2bea2aa3fd23d3b31733a9385acc8913f1e420.
- This confirms a clean local reset using the same migration versions now recorded in production. The subsequent progress.md-only commit does not change application or migration content.
- PR #14 remains draft. No production application deployment or merge has occurred.

## Post-migration production smoke — 20 December 2026

- Production /api/health returned HTTP 200 with status ok after all eight schema migrations.
- Production homepage returned HTTP 200 and did not contain demo identities. The deployed production application remains on its prior version; this check confirms schema-only migration compatibility and service health, not deployment of the new UI.
