# ZOVELI V2 — Progress Log

Last updated: 19 December 2026. Read this file at the start of every ZOVELI task and update it before ending.

## Identity and infrastructure
- ZOVELI V2 only. Never mix with legacy jobthevibecoder-cloud/zoveli repo, deployment or data.
- Vercel project: zoveliv2 (prj_rLF6na8NYTamzfhOghE2l7YNtiOG). Production URL: https://zoveliv2.vercel.app.
- Latest Git-backed production deployment: dpl_JDtWQSBR2sWRgZy5DV5YF6kEp8cC (READY), alias https://zoveliv2.vercel.app.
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
- Likely remaining causes are Supabase Auth Site URL / allowed redirect URL configuration or a custom Confirm Signup email template using `{{ .SiteURL }}` instead of `{{ .ConfirmationURL }}` / `{{ .RedirectTo }}`. Need inspect Supabase URL Configuration and the exact email link/template before changing app code.
- No code, Supabase settings, user records, or deployments changed during this investigation. Signup verification remains blocked pending redirect configuration diagnosis.
