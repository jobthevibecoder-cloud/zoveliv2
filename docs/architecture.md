# ZOVELI V2 Architecture

## System boundary
Browser — HTTPS/PKCE/cookie session — Vercel Next.js App Router — server actions/route handlers/future Edge Functions — Supabase Auth, Postgres with RLS and Storage.

## Rationale
A small modular monolith reduces early operational burden. Supabase provides managed Auth, Postgres, RLS and Storage; Next.js is the SSR/BFF surface. Critical business rules stay in server-only modules or database transactions, not client JavaScript. Introduce a separate API only when scale, integration boundaries or operational requirements justify it through an ADR.

## Domains
- Identity and roles: Supabase Auth, profile, trusted role grants.
- Supply: providers, memberships, listings.
- Discovery: published non-demo listings and approved reviews.
- Planning: traveller-owned itineraries and saved places.
- Commerce (not active): booking snapshots, booking items and payment attempts; trusted server logic only.
- Trust/safety: support, privacy requests, consent records and audit trail.

## Trust boundaries
Browser is untrusted. Publishable Supabase key is public and safe only with RLS. Secret/service-role keys bypass RLS and are server-only. Provider accounts cannot access other suppliers. Payment callbacks remain untrusted until authenticated and reconciled. Processor/subprocessor access requires contractual and transfer review.

## Environments
Separate local, preview/staging and production resources. Never reuse production credentials/data in preview. V2 uses its own Supabase database and Vercel project. Legacy zoveli remains isolated and out of scope.
