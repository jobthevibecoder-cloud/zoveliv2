# ZOVELI V2 — Progress Log

Last updated: 19 December 2026. Read this file at the start of every ZOVELI task and update it before ending.

## Identity and infrastructure
- ZOVELI V2 only. Never mix with legacy jobthevibecoder-cloud/zoveli repo, deployment or data.
- Vercel project: zoveliv2 (prj_rLF6na8NYTamzfhOghE2l7YNtiOG). Production URL: https://zoveliv2.vercel.app.
- Latest confirmed Git-backed production deployment before this feature branch: dpl_EFJ6VebNDsxbYpr9PwYyRMwWqwNw (READY), alias https://zoveliv2.vercel.app.
- Dedicated Supabase project: ynnddaqxsykfmpvxcuxz (eu-north-1).
- Public GitHub source: https://github.com/jobthevibecoder-cloud/zoveliv2; branch main.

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
- Feature branch: feat/session-aware-navigation-profile-settings, based on main commit 0aae0ebefad2323c293466e8362ca9de88e8e912. Changes are submitted through a PR; production has not been changed by this branch.
- Added an auth-aware site header: verified initial user state is loaded server-side with Supabase getUser; the client header tracks INITIAL_SESSION, SIGNED_IN, SIGNED_OUT and token changes through onAuthStateChange.
- Updated proxy.ts to forward response headers returned with Supabase cookie refreshes, in addition to updating request and response cookies.
- Added an authenticated profile display-name editor. It validates 2–80 characters server-side and updates only the signed-in user's profiles row. Existing profiles SELECT/UPDATE RLS policies bind access to auth.uid(); no schema migration, privileged key or broad policy was added.
- Supabase database check: public profiles has one row; listings, saved_places, itineraries and itinerary_items have zero rows. Catalogue remains intentionally empty until real providers are onboarded.
- Supabase Security Advisor reports leaked-password protection is disabled. This dashboard-level setting remains open for user configuration.
- Preview build and browser verification of auth navigation/profile editing are pending. No production rollout is claimed until preview checks pass and the PR is merged.
