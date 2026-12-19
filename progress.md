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
- Latest pre-connection progress commit: bc14c62f7796e443086574eeeef7ab8f5e3444b7.
- Tree verification: 75 blobs; all app/docs/config files, progress.md and lockfile restore assets present; no bootstrap .gitkeep or temporary upload files.
- Original pnpm-lock.yaml preserved losslessly as 32 ordered gzip/base64 parts in pnpm-lock-parts/. Rebuild using bash scripts/restore-lockfile.sh.
- Restore verification passed from a fresh public GitHub clone: exact 133,014 bytes; SHA-256 9e96333c4bff16188a2f6301de48e5a3aa7302cdd3328544a355713ffdf94846.
- User explicitly wants the GitHub repository PUBLIC. Never commit real environment values/secrets.

## Vercel Git integration — connected, awaiting first Git deployment
- On 19 December 2026 the user confirmed completion of Vercel Settings > Git connection.
- Vercel Git deployment context now confirms existing project zoveliv2 is linked to GitHub repository jobthevibecoder-cloud/zoveliv2 (GitHub provider).
- Existing Vercel project remains the target; no duplicate project created. Legacy projects zoveli-web and zoveli-backend remain linked only to legacy repo zoveli.
- GitHub main commit at connection check: bc14c62f7796e443086574eeeef7ab8f5e3444b7.
- The currently live production deployment is still the earlier direct/API deployment, not yet proven to originate from GitHub.
- Immediately after connection, Vercel had not yet produced a deployment for branch main. A new progress.md commit is being pushed to main to trigger and verify the first Git-based build. Confirm deployment source commit/repo before declaring automation verified.
- Keep Vercel environment variables in Vercel only: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, ENABLE_EXPERIMENTAL_COREPACK. Do not copy values into GitHub.

## Secrets and environment
- No service-role key is configured. .env.example has placeholders only; .gitignore excludes real .env* except .env.example.
- Vercel install command: bash scripts/restore-lockfile.sh && pnpm install --frozen-lockfile.

## Verification and blockers
- Source workspace pnpm typecheck, lint and build passed before transfer. Hosted production build is READY; / and /api/health on production URL returned HTTP 200.
- Supabase Auth E2E needs Site URL/redirect allow-list (include /auth/callback) and email delivery. Two-user RLS/E2E, mobile/accessibility coverage remain.
- Legal pages are pre-launch drafts; counsel and operating-entity/market sign-off required.

## Remaining product work
1. Verify the first deployment from GitHub main and confirm automatic deployment on subsequent pushes.
2. Configure Supabase Auth redirects/email and test signup/login/reset.
3. Test RLS isolation and role escalation; add browser E2E, mobile, keyboard and accessibility evidence.
4. Complete provider onboarding/verification/moderation and transactional booking/pricing/payment/refund/reconciliation before enabling money flows.
5. Obtain counsel review and market launch approval.
