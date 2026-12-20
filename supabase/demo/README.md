# ZOVELI V2 local DEMO fixtures

Synthetic acceptance fixtures are created only by `scripts/seed-demo.mjs`. They are not real businesses, reviews, inspections, documents, customers or payments.

## Safety boundary

- The seed script requires `--confirm-local-demo-seed`, a local URL at `localhost:54321`, and a local Supabase service-role key.
- It refuses hosted Supabase URLs, including the production project `ynnddaqxsykfmpvxcuxz`.
- All test accounts use `@demo.zoveli.invalid`; all provider and listing names are prefixed DEMO.
- All seeded listings have `is_demo=true`; the public catalogue and place detail route must never display them.
- Synthetic verification documents are generated as watermarked DEMO-only PDFs and uploaded to local private Storage.
- A simulated payment row uses a `demo_sandbox` provider reference. No external processor, real charge, payout or webhook is called.
- Reset local test data with `supabase db reset`; do not delete or reset hosted environments.

## Local workflow

1. Start the local stack and run all migrations:
   `supabase start`
   `supabase db reset`
2. Run database regression tests:
   `supabase test db`
3. Read the local environment variables:
   `supabase status -o env`
4. Set `LOCAL_SUPABASE_URL=http://127.0.0.1:54321`, `LOCAL_SUPABASE_SERVICE_ROLE_KEY` to the local service-role key, and a unique `DEMO_SEED_SECRET` of at least 24 characters. Never commit these values.
5. Run `pnpm demo:seed`. The script prints each local demo email and its unique derived password for the test session.
6. Run the app against local Supabase and execute authenticated browser tests.

The seed operation is idempotent for its fixed fixture IDs and reserved demo email namespace. It does not create or update any real user account.
