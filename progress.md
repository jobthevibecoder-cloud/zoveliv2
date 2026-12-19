# ZOVELI V2 — Progress Log

Last updated: 19 December 2026
Project: ZOVELI V2 only. Keep fully separate from legacy jobthevibecoder-cloud/zoveli (repo, deployments and database).
Rule: read this file at the start of every ZOVELI task and update it before ending.

## Infrastructure
- Vercel project: zoveliv2, ID prj_rLF6na8NYTamzfhOghE2l7YNtiOG.
- Live production URL: https://zoveliv2.vercel.app
- Production deployment: dpl_2KWaexv1u1mdgYP1A3b6poNUaSj3 (READY).
- GitHub repository: https://github.com/jobthevibecoder-cloud/zoveliv2 (PUBLIC; user explicitly confirmed public visibility).
- Dedicated Supabase project: ynnddaqxsykfmpvxcuxz, eu-north-1. Never use legacy Neon Auth/database.

## Stack and product
- Next.js App Router, React, TypeScript, pnpm, Supabase Auth/Postgres/RLS/Storage.
- Tourism discovery/planning platform; food is the first vertical.
- No fabricated supply or reviews. Catalogue remains empty until genuine providers/listings are added.
- Checkout, payments and payouts remain disabled pending complete transaction, security and compliance workflows.

## Implemented
- Responsive homepage/catalogue empty-state, provider information, sign-in/sign-up, callback, sign-out, password recovery/update, member area.
- Legal routes: privacy, terms, cookies, provider terms, cancellations.
- Member features include saved places, itineraries, support and privacy request intake.
- Engineering/compliance documentation: SDLC, architecture, engineering rules, compliance register, privacy data map, known risks and guide.
- Supabase schema: 16 RLS-enabled tables; role and provider-member helpers in private schema; storage bucket for listing media.

## Security and configuration
- Browser uses Supabase publishable key only; no service-role key.
- Vercel environment values stay in Vercel. Variable names: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, ENABLE_EXPERIMENTAL_COREPACK. Never put real values in GitHub.
- .gitignore excludes .env* except placeholder .env.example, .vercel, node_modules, .next, build output and temporary deployment artifacts.
- Only .env.example exists in source; it contains placeholders.
- Repository is public by user choice. No secrets or real environment values may be committed.

## Verification
- pnpm typecheck, lint and build passed in source workspace.
- Vercel production deployment is READY.
- HTTPS smoke checks to / and /api/health on https://zoveliv2.vercel.app return HTTP 200.
- Signup/login end-to-end still depends on Supabase redirect allow-list and email delivery configuration.
- Legal text is pre-launch draft and needs review for the selected operating entity and markets.

## Current GitHub synchronization
- Public repository was initialized. Full source tree is being assembled as one main-branch commit.
- Current staged tree includes all app routes, UI components, styles, docs, package/config files and .env.example.
- Pending: restore and commit pnpm lockfile, ensure this progress file is included, remove bootstrap .gitkeep, create the complete source commit, then connect the EXISTING Vercel project to this repo in Vercel Settings > Git. Do not create a second Vercel project.
- Keep branch main as Vercel's production branch. Check build and /api/health after Git integration.
- Legacy repo jobthevibecoder-cloud/zoveli remains untouched.

## Remaining work
1. Complete GitHub source commit and connect existing Vercel project.
2. Configure Supabase Auth Site URL and redirect allow-list (include /auth/callback) and email delivery; test real signup/login/reset.
3. Run two-user RLS and privilege-escalation tests; add browser E2E, mobile, keyboard and accessibility evidence.
4. Finish provider onboarding, verification/moderation, booking, pricing, payment, cancellation/refund and reconciliation workflows before enabling transactions.
5. Obtain legal review, operating-entity details and launch-market approval before accepting real customers.
