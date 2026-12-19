# ZOVELI V2

A separate tourism discovery and itinerary platform, food vertical first.

Start every session by reading progress.md, then guide.md, docs/SDLC.md, docs/engineering-rules.md and docs/known-risks.md.

Stack: Next.js App Router, Supabase Auth/Postgres/RLS/Storage and Vercel.

Local setup:

    pnpm install
    cp .env.example .env.local
    pnpm dev

Quality gates:

    pnpm lint
    pnpm typecheck
    pnpm build

Never put a Supabase secret/service role key in a browser variable. This V2 preview is not a production launch; booking/payments, provider onboarding, payouts, refunds and country legal approval remain gated.

Legacy zoveli is isolated; do not mix code or environment data.
