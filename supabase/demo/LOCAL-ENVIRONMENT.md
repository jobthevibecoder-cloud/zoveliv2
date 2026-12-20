# Local Supabase demo environment (no recurring hosted branch)

This is the selected zero-recurring-hosted-cost route for ZOVELI V2 synthetic testing.

## Safety boundary

- Use only a local Supabase stack (Docker + Supabase CLI) for fixtures.
- Do not create a hosted Supabase branch or project for this workflow.
- Do not run fixture SQL against the live project `ynnddaqxsykfmpvxcuxz`.
- Do not copy production rows, Auth users, storage objects, secrets, or personal data into local.
- Local Auth users and every fixture must use conspicuous `@demo.zoveli.invalid` addresses and synthetic values.
- Never present synthetic provider verification, reviews, ratings, or listings as real.
- Payment attempts are simulation records only; no processor credentials, real charges, payouts, or webhooks.

## Important schema reproducibility blocker

The current repository contains provider/trust feature migrations, but it does not contain a complete baseline migration for the core public schema currently present in the V2 database. There is also no committed `supabase/config.toml`. Therefore a clean local stack cannot yet reproduce the current app database by simply running `supabase start` and `supabase db reset`.

Do not work around this by inserting fixture rows into production or by guessing missing table definitions. The baseline schema must first be recovered as schema-only DDL and committed as a reviewed migration. Schema export must exclude all row data and secrets. Review generated DDL for extensions, auth/storage dependencies, policies, triggers, functions, grants, and cron jobs before using it locally.

## Local bootstrap sequence (after baseline migration is reviewed)

1. Install Docker Desktop and the Supabase CLI on the development machine.
2. Create/validate `supabase/config.toml` and a schema-only baseline migration.
3. Start the local stack with `supabase start`.
4. Apply all migrations and verify a clean reset using `supabase db reset`.
5. Add the deterministic seed script only after all table constraints, triggers, and policies are verified.
6. Seed only local Auth identities and DEMO fixture rows; ensure reset is repeatable.
7. Run app checks and browser tests against the local URL and local anon/publishable key.
8. Tear down the stack when finished with `supabase stop`.

## Fixture acceptance

A successful run must prove:
- Six provider states (incomplete, needs information, verified/pending listing moderation, suspended, duplicate candidate, expired).
- Listing moderation paths (draft, pending, changes requested, rejected, published-demo, archived).
- Trust submissions, evidence metadata, reports, appeals, inspection and compliance workflows.
- Traveller saved-place, itinerary, support, consent and privacy-request flows.
- Simulated booking/payment state transitions only, with no external processor calls.
- RLS denies cross-user and cross-provider access.
- Public discovery excludes every demo listing outside explicit demo/test mode.

Until a clean local reset and browser E2E run pass, report the implementation as incomplete.
