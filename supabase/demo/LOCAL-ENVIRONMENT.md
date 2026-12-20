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

## Schema baseline and validation status

A schema-only baseline has now been reconstructed from the live V2 catalog and committed as `supabase/migrations/20261219093847_zoveliv2_initial_platform_schema.sql`. It creates only the core platform schema, indexes, RLS policies and Auth profile bootstrap trigger. It does not export rows, Auth identities, Storage objects, secrets or environment values. Three missing early hardening migration versions are represented by no-op history markers because their final safe policies/helpers are already folded into the baseline.

The local stack configuration is committed at `supabase/config.toml` (Postgres 17, local Auth callback URLs). A GitHub Actions workflow now runs `supabase start`, `supabase db reset` and `supabase test db`. A pgTAP regression test checks that every public table has RLS and that anonymous discovery hides demo listings. This is not yet proven until the workflow passes; any SQL or migration failures must be fixed before fixtures are seeded.

Do not push the reconstructed baseline as a new production migration. Its version already exists in the hosted migration history. It exists to make clean local resets reproducible; hosted V2 remains untouched.

## Local bootstrap sequence

1. Install Docker Desktop and the Supabase CLI on the development machine.
2. Run `supabase start` from the V2 repository.
3. Run `supabase db reset`; this applies the baseline and every committed feature migration.
4. Run `supabase test db` and confirm the local database regression tests pass.
5. Set `LOCAL_SUPABASE_URL=http://127.0.0.1:54321`, `LOCAL_SUPABASE_SERVICE_ROLE_KEY` to the service-role key shown by `supabase status -o env`, and a unique `DEMO_SEED_SECRET` of at least 24 characters. Keep these values local and out of Git.
6. Run `pnpm demo:seed`. The script refuses any non-local URL, creates reserved `@demo.zoveli.invalid` Auth users, synthetic providers/listings/trust cases and private DEMO-only PDF evidence, and prints unique test credentials.
7. Run the app and authenticated browser tests against local Supabase. All seeded listings are `is_demo=true`; no production data or real payment processor is used.
8. Stop the stack with `supabase stop` when finished.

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
