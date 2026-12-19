# ZOVELI V2 — Guide

ZOVELI V2 is a clean separate project for a worldwide tourism discovery and planning platform, food-first in delivery. This guide applies only to V2. Never merge code, credentials, data or deployments with the legacy zoveli project.

## Start every work session
1. Read root progress.md first.
2. Read docs/known-risks.md, this guide, docs/SDLC.md and docs/engineering-rules.md.
3. Check the active branch, Vercel deployment, Supabase migrations and recent test evidence.
4. Work in an end-to-end vertical slice, test it and update progress.md before ending.

## Stack and product boundaries
Next.js App Router on Vercel; Supabase Auth with cookie-based SSR sessions using @supabase/ssr and PKCE; Supabase Postgres with RLS; Supabase Storage. Browser has the public publishable key only. Server actions, route handlers or Edge Functions own privileged state transitions.

Do not invent providers, reviews, ratings, images or verification claims. Public queries show published non-demo listings only. Traveller data is private to its owner. No booking, checkout, payout or payment promises until server-side pricing, booking snapshots, contracts, merchant onboarding, reconciliation and refunds are implemented and tested. Enable markets country by country after legal review.
