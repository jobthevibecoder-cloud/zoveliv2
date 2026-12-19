# ZOVELI V2 — Engineering Rules

These rules are mandatory. Read progress.md at the beginning of every session.

## Architecture and code
1. Keep clear domain boundaries and cohesive modules. Cross-domain writes go through the owning service/action/function.
2. Separate browser and server code. Secrets never enter NEXT_PUBLIC variables, client bundles, source control or logs.
3. Identity comes from verified Supabase Auth server-side getUser/claims, never a user-provided ID or unverified local state.
4. Business-critical transitions run in server actions, route handlers, Edge Functions or database transactions. The browser requests; the server decides.
5. Validate input server-side, encode output, use parameterised queries. No unsafe HTML injection or arbitrary URL fetch.
6. Fail closed on missing configuration, failed authorisation, unavailable payment evidence or unknown state.
7. Every state-changing external integration needs timeouts, bounded retries, idempotency, audit and observability appropriate to risk.
8. Never catch an error and claim success.

## Database and security
1. RLS on every table in an exposed schema. Tests prove owner access and cross-user denial.
2. Signup metadata can never grant admin/provider/support roles. Role assignment is trusted admin/server work.
3. Privileged helpers belong in private schema, use a safe search_path, revoke PUBLIC execute and grant only necessary roles.
4. Clients cannot create/update bookings, payment attempts/events, provider verification, moderation, payout or audit events.
5. Money uses integer minor units with currency code; never floating point.
6. Time uses timestamptz; display respects selected locale/timezone.
7. Use uniqueness and idempotency to prevent duplicate bookings, reviews, callbacks and fulfilment.
8. Do not hard-delete financial/audit records without approved retention and accounting rules.

## Authentication and privacy
1. Use Supabase SSR cookie sessions through @supabase/ssr and PKCE. Never manually copy refresh tokens into localStorage or URLs.
2. Verify identity server-side and load roles from trusted database state; check object ownership on every operation.
3. Minimise collection. Do not ask for precise location, phone, identity evidence or sensitive food/health details without a defined purpose and lawful basis.
4. No PII, access tokens, auth codes, passwords, payment credentials or support text in analytics/ordinary logs.
5. Consent is granular and withdrawable; essential storage is separate from analytics/marketing.
6. Export/deletion is a verified workflow with retention exceptions and processor propagation, not unconditional database delete.

## UI and accessibility
1. Support 360px mobile, 768px tablet and 1280px+ desktop.
2. All controls keyboard accessible, visible focus, accessible labels/errors and semantic landmarks.
3. WCAG 2.2 AA is the target; colour alone cannot convey meaning; honour reduced motion.
4. Async screens provide loading, empty, error, success and permission-denied states.
5. Never invent catalogue supply or social proof; disclose preview/demo data.

## Marketplace and payments
1. Recompute checkout totals server-side from current accepted listing prices and fees; store immutable booking snapshots.
2. Browser redirect does not prove payment. Confirm provider callback/query, exact amount/currency/reference and process idempotently.
3. Unknown/timeout payment states enter reconciliation, never guessed success/failure.
4. Cancellation/refund is market and contract specific; mandatory statutory consumer rights override product wording.
5. Providers see only their own service items and minimal traveller data.
6. Payout, escrow, tax withholding, money transmission and agency model require legal/payment-provider review before implementation.

## Dependencies and change discipline
Pin reproducible versions and commit lockfile. Review security advisories/releases. Avoid duplicate dependencies without an ADR. Run secret scanning and dependency audit. Add regression tests with bug fixes. Update progress.md at session close.
