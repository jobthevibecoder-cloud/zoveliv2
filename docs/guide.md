# ZOVELI V2 — Working Guide

ZOVELI V2 is a clean project for a tourism discovery and planning platform, worldwide in ambition and food-first in delivery. This file applies only to V2; do not merge its code, database, secrets or deployments with the legacy zoveli project.

## Start every session
1. Read root progress.md first.
2. Read docs/known-risks.md, this guide, docs/SDLC.md and docs/engineering-rules.md.
3. Check active branch, current Vercel deployment, current Supabase migrations and latest test evidence.
4. Work in a complete vertical slice; test; update progress.md before ending.

## Stack and boundaries
- Next.js App Router on Vercel.
- Supabase Auth with cookie-based SSR sessions using @supabase/ssr and PKCE.
- Supabase Postgres is the source of truth, RLS is mandatory, Supabase Storage for media.
- Browser has only the public publishable key. Secret/service-role keys are server-only and must not be placed in NEXT_PUBLIC variables.
- Server actions, route handlers or Edge Functions own every privileged state transition.

## Product rules
- Do not invent providers, reviews, ratings, photos or verification claims.
- Public listing queries expose published non-demo listings only.
- Traveller data is private to its owner; providers receive only the information needed to fulfil their own service.
- No checkout/payment/payout until server-side pricing, immutable booking snapshots, provider contract, merchant onboarding, refunds and reconciliation are implemented and tested.
- Market availability is enabled country by country after legal review.
