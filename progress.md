# ZOVELI V2 — Progress Log

Last updated: 19 December 2026. Read this file at the start of every ZOVELI task and update it before ending.

## Identity and infrastructure
- ZOVELI V2 only. Never mix with legacy jobthevibecoder-cloud/zoveli repo, deployment or data.
- Vercel project: zoveliv2 (prj_rLF6na8NYTamzfhOghE2l7YNtiOG). Production URL: https://zoveliv2.vercel.app.
- Production deployment dpl_2KWaexv1u1mdgYP1A3b6poNUaSj3 is READY.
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
- Tree verification: 75 blobs; all app/docs/config files, progress.md and lockfile restore assets present; no bootstrap .gitkeep or temporary upload files.
- Original pnpm-lock.yaml preserved losslessly as 32 ordered gzip/base64 parts in pnpm-lock-parts/. Rebuild using bash scripts/restore-lockfile.sh.
- Restore verification passed from a fresh public GitHub clone: exact 133,014 bytes; SHA-256 9e96333c4bff16188a2f6301de48e5a3aa7302cdd3328544a355713ffdf94846.
- A later commit may update this progress.md; use the latest main commit as truth.

## Secrets and environment
- Actual Vercel environment stays in Vercel only: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, ENABLE_EXPERIMENTAL_COREPACK.
- No service-role key is configured. .env.example has placeholders only; .gitignore excludes real .env* except .env.example.
- User explicitly wants the GitHub repository PUBLIC. Never commit real environment values/secrets.

## Verification and blockers
- Source workspace pnpm typecheck, lint and build passed before transfer. Hosted production build is READY; / and /api/health on production URL returned HTTP 200.
- Vercel installCommand set to: bash scripts/restore-lockfile.sh && pnpm install --frozen-lockfile.
- Existing Vercel project remains unlinked from GitHub. Current MCP tools cannot link an existing unlinked project; sandbox has no authenticated Vercel CLI. Complete one manual step: Vercel project Settings > Git > Connect Git Repository > jobthevibecoder-cloud/zoveliv2. Keep this existing project; main is the production branch. Then verify push-triggered deployment.
- Supabase Auth E2E needs Site URL/redirect allow-list (include /auth/callback) and email delivery. Two-user RLS/E2E, mobile/accessibility coverage remain.
- Legal pages are pre-launch drafts; counsel and operating-entity/market sign-off required.

## Remaining product work
1. Connect existing Vercel project to the GitHub repo; verify automatic deployments.
2. Configure Supabase Auth redirects/email and test signup/login/reset.
3. Test RLS isolation and role escalation; add browser E2E, mobile, keyboard and accessibility evidence.
4. Complete provider onboarding/verification/moderation and transactional booking/pricing/payment/refund/reconciliation before enabling money flows.
5. Obtain counsel review and market launch approval.