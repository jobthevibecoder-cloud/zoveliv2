# ZOVELI V2 — Demo data, end-to-end validation and remaining phases

## Decision
Use deterministic, synthetic fixtures to exercise every workflow before real provider onboarding. Demo data is never evidence of a real business, never eligible for public trust claims, and never mixed with genuine customer/provider records.

## Environment strategy
- Production remains the live ZOVELI V2 environment. Do not seed synthetic providers, identity files, reports, reviews, bookings or payments into it.
- Use an isolated Supabase development/preview database and Vercel preview deployment for fixtures. If a dedicated Supabase branch is unavailable or would incur an unapproved charge, use a local Supabase stack; do not silently seed the production project.
- Keep fixtures in version control as deterministic SQL/factory data, marked `is_demo=true` or a dedicated demo namespace. Ensure all public catalogue queries exclude demo listings and all trust profiles show a prominent DEMO banner.
- Use synthetic names, reserved example domains, fictional registration identifiers, and generated non-government document files with large DEMO watermarks. Never use real people's IDs, permit numbers, phone numbers or addresses.
- Demo users must be distinct auth users in the isolated environment (admin, provider owner, second provider owner, traveller, support/admin reviewer). No shared passwords, production accounts or elevated roles are seeded into production.
- Provide idempotent reset/seed scripts scoped only to demo fixture IDs. Never run destructive reset against the production Supabase ref.

## Seed dataset matrix
Create a deterministic demo world with:
1. Provider Alpha: application pending; missing required evidence; demonstrates incomplete submission and validation.
2. Provider Bravo: needs-information; one rejected evidence item and reviewer feedback; demonstrates resubmission.
3. Provider Charlie: verified, current documents and current inspection; listing pending review; demonstrates approved trust profile and listing publication in preview only.
4. Provider Delta: suspended/restricted with open compliance event and customer report; demonstrates enforcement and reinstatement controls.
5. Provider Echo: duplicate candidate matching Alpha on synthetic registration/email; demonstrates human duplicate review without auto-rejection.
6. Provider Foxtrot: expired evidence and verification; demonstrates scheduled/manual expiry, badge removal and listing hiding.
7. Listings: draft, pending_review, needs_changes, rejected, published-demo and archived states. All are `is_demo=true`.
8. Customer scenarios: saved listing, itinerary with ordered items, support case, privacy request, consent receipt and review tied to a completed demo booking item.
9. Booking/payment scenarios: pending, confirmed, cancelled/refunded state-machine fixtures and payment attempts with provider sandbox references only. Never use live payment credentials or actual charges.
10. Trust scenarios: submitted appeal, open report, inspection passed/conditional/failed, duplicate open/dismissed/confirmed and compliance open/resolved.

## Workflow acceptance
- Auth: signup, confirmation, login, logout, password reset and session persistence.
- Provider lifecycle: apply → admin request information → resubmit → approve → activate → profile update → submit verification → upload synthetic evidence → document review → verify with bounded expiry.
- Listing lifecycle: draft → submit → request changes → resubmit → approve/publish → hide/unpublish → archive. Enforce provider verification and compliance gate.
- Trust lifecycle: duplicate flag → human resolution; inspection scheduling/result/corrective actions; customer report → investigation → action/dismissal; appeal → independent decision; compliance restriction/suspension → reinstatement; expiry job removes badge and hides listings.
- Traveller: discovery/search/filter/sort, listing detail, save, itinerary create/edit/reorder, support, privacy request, consent grant/withdrawal, review eligibility/moderation.
- Isolation: provider A cannot read/write provider B records or private evidence; traveller cannot access provider/admin operations; anon sees only public-safe provider/trust fields; admin operations reject non-admins.
- Reliability: idempotent submissions/payment callbacks, concurrency/duplicate prevention, validation errors, rate limits, audit logs, retry handling, empty/error/loading states, mobile/keyboard/screen-reader coverage.
- All tests assert both expected success and expected denial paths.

## Remaining product phases
### Phase A — demo/test infrastructure
Isolated database, seeded synthetic identities and businesses, reset/seed tooling, visible DEMO mode, deterministic test accounts and test fixtures.

### Phase B — food discovery V1
Real listing detail pages, search, category/price/location filters, sort, pagination, listing media upload/moderation, provider opening hours/availability/contact details, SEO metadata and map/location UX. Demo rows remain excluded from public production discovery.

### Phase C — traveller experience V1
Saved places, itinerary editing/reordering, share/export, support/privacy request handling, consent preferences and eligible post-visit review workflow.

### Phase D — provider operations V1
Provider profile completeness, team/member management, listing inventory/media/menu/hours, listing analytics, notifications, support and audit history.

### Phase E — transactional architecture (sandbox only until approvals)
Booking quote and immutable price snapshots, inventory/availability holds, idempotent booking state machine, cancellation/refund rules, payment adapter interface, signed webhook verification, ledger/reconciliation, provider settlement calculations, disputes and admin operations. Test only with provider sandbox credentials and test cards.

### Phase F — production launch gate
Independent security review, two-account RLS tests, full browser E2E, accessibility/mobile/performance, malware scanning and quarantine for uploads, evidence retention/deletion, monitoring/alerts/backups/incident response, privacy/legal review, operator/market sign-off, processor/merchant approvals, tax and consumer-protection review. No live payments or payouts until every relevant gate is approved.

## Hard launch constraints
- Synthetic data never becomes public proof, testimonials, reviews or actual provider verification.
- Never seed production with demo users or data.
- No live payments, bookings, refunds or payouts without legal/operating entity, supported market, processor approval, complete ledger/reconciliation, security testing and user acceptance.
- Never claim a workflow is E2E-tested based only on route HTTP 200 or a successful build.
- Maintain progress.md and known-risks.md with actual test evidence and blockers.
