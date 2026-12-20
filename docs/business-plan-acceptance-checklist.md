# ZOVELI business-plan product acceptance checklist

**Source documents found in the user's Library (20 December 2026):**
- `ZOVELI_Comprehensive_Business_Plan_2026_2030.pdf` — 33 pages; broad strategic and operating blueprint.
- `ZOVELI_Full_Business_Plan_2026.docx` — longer platform-first plan prepared 1 October 2026.
- `ZOVELI_Full_Business_Plan_2026.pdf` — related PDF version.

These are product direction documents, not proof that features are implemented. This checklist converts their intended product into acceptance gates. The comprehensive 2026–2030 plan is the clearest current strategic roadmap; the other full plan is a companion reference for product and operating intent.

**Architecture decision (owner-confirmed 20 December 2026):** ZOVELI V2 intentionally supersedes the earlier technical implementation plan and is the sole authoritative implementation. The previous NestJS/TypeORM stack is not a target for V2. Continue with Next.js App Router, React, TypeScript, Supabase Auth/Postgres/RLS/Storage and Vercel, as recorded in [ADR 0001](decisions/0001-v2-architecture-supersedes-legacy-plan.md). The business plan remains authoritative for vision, customer journeys, operating model, economics and launch gates; evaluate those outcomes against V2 rather than recreating legacy code.

## Implementation status — 20 December 2026

**Completed in the local acceptance phase:** reproducible local Supabase reset from committed migrations; isolated synthetic provider/traveller/trust fixtures with private DEMO-only PDF evidence; database RLS regression and cross-account isolation checks; anonymous exclusion of demo listings; searchable food catalogue and public detail routes gated to published, currently verified, non-demo listings; Next.js production build and HTTP route smoke tests. CI run `50578391178` passed.

**Current implementation after PR #14 work (not yet accepted/merged):** structured food details, provider entry forms, independent admin food-detail verification, expiry/invalidation rules, publication gating, category/price discovery filters and a persistent ordered day-planner foundation are implemented on a draft feature branch. The first CI run exposed a syntax error and later fixes are awaiting a fresh successful run. Vercel preview deployment is rate-limited by the free daily deployment quota. No production database or deployment has been changed.

**Still pending before a real destination launch:** genuine evidence and human verification for a real provider; onsite/field-agent inspection workflow; real food inventory and independently confirmed opening hours; photos/media and editorial collections; proximity discovery and ranking; live route ETAs, capacity and availability-aware itinerary optimization; full browser-driven acceptance; My Day/offline ticket, booking, fulfilment, support and completion journey; notifications; malware scanning and evidence retention/deletion; monitoring, incident response, unit economics and destination go-to-market acceptance. Synthetic demo records do not count as real supply, real reviews or evidence. Bookings, live payments and payouts remain disabled until their separate launch gates pass.

## Strategic product definition

ZOVELI is a Kenya-born tourism and local-experience platform, with food as the first complete vertical—not a restaurant directory or delivery app. Its purpose is to connect trusted local supply with travelers through discovery, planning, booking, journey execution and memory.

Vision: make local discovery across Africa as easy to access as opening a guidebook, while making purchased experiences as dependable as carrying a digital ticket.

Mission: connect travelers with verified local places, people and experiences through one platform for discovery, planning, booking and journey execution.

Product spine:

`Discover → Explore → Plan → Pay → My Day → Current Stop → Fulfilment → Completion → My Days`

Guiding principles: trust before scale; local before generic; journey over transaction; structured data before AI; offline resilience for acquired tickets; modularity across verticals; human support when systems fail; responsible growth; privacy by design; economic participation for local providers.

## Acceptance checklist

### 1. Platform foundations
- [ ] Identity, profiles and server-enforced roles for travellers, providers, field agents, support and admins.
- [ ] Reusable location, catalog, discovery, planning, booking, payment, verification, review, media, notification, support, analytics and audit capabilities.
- [ ] Clear platform-vs-vertical boundaries; food-specific fields do not leak into shared platform contracts.
- [ ] A second vertical can reuse platform capabilities without rewriting identity, booking, payment, review, notification or verification.
- [ ] Versioned migrations, backups, monitoring, request tracing and operational audit.

### 2. Food vertical and trusted supply
- [~] Structured food places: name, coordinates/address, descriptions, price level, hours, categories, owner relationship, independent food-detail verification and publication states, menu information. Photos/media remain outstanding.
- [~] Provider can create and maintain a business listing and submit structured food details; actual claim/ownership proof and real supply verification remain pending.
- [ ] Listing ownership is separate from verification and publication state.
- [~] Independent admin food-detail review now requires identity, location, menu, hours, price, visit-duration and food-safety checks with evidence notes. Field-agent assignment, onsite checklist, geotagged photo match and inspection operations remain outstanding.
- [ ] Verification outcomes remain separate from listing publication state.
- [~] Public catalogue now requires current provider trust plus independently verified food details and excludes demo listings. Real supply is not yet present; local demo acceptance remains synthetic and isolated.

### 3. Discovery and editorial guidebook
- [~] Search by text, city, category, price level and opt-in approximate nearby sorting (straight-line distance) is implemented. Admin-managed curated collections accept only currently eligible listings. Ratings and real availability remain dependent on genuine reviews and booking/capacity data.
- [~] Public discovery enforces publication, non-demo, current provider trust and fresh independent food-detail verification server-side.
- [~] Admin-managed collections support a title, description and verified-place curation. Richer editorial context and media remain outstanding.
- [~] Day plans open an external Google Maps route using the start location and ordered stops. Embedded map orientation and road-time estimates remain outstanding.
- [ ] Ranking/recommendation behavior is explainable and diagnosable.
- [ ] AI may assist planning/recommendations but is not source of truth for inventory, pricing, availability or payments.

### 4. Planning and itinerary engine
- [~] Day planner captures date, start location/time, available time, budget, interests, travel mode, transfer buffer and walking tolerance.
- [~] Ordered stops persist with place, visit duration, known price, booking requirement and stop status; explicit time windows and booking availability remain outstanding.
- [~] Planning checks recorded opening hours, visit duration, user-entered transfer buffers and known prices. Live travel-time estimates, capacity, availability and geographic clustering remain outstanding.
- [~] Itinerary shows known costs, unknown-price warnings, time/budget conflicts, opening-hour warnings and booking-contact reminders; full inclusions and live availability remain outstanding.
- [ ] Saved places and itinerary persist across sessions.

### 5. Booking, ticketing, My Day and memory
- [ ] Stable booking reference, customer, date/time, immutable item/price snapshots, payment and fulfilment states, cancellation state and audit history.
- [ ] Explicit lifecycle for pending, confirmed, active, completed, cancelled, refunded and interrupted states.
- [ ] Persistent My Day visible from the main experience; reload/close/reopen does not lose bookings.
- [ ] Active view prioritizes current stop, upcoming stops, authorized ticket/code, timing, route, payment state, support and sync state.
- [ ] Previously acquired ticket information is available offline after secure synchronization.
- [ ] Completed journeys become My Days with receipts, review eligibility and personal history.

### 6. Payments and financial integrity (sandbox first)
- [ ] Provider-neutral payment abstraction; Kenya path prioritizes mobile money/M-Pesa when commercially and legally ready.
- [ ] Payment attempts record provider reference, amount, currency, status, idempotency and timestamps.
- [ ] Separate initiation, collection/confirmation, settlement, refund, dispute/chargeback and provider payout.
- [ ] Verified webhook authentication, replay protection, idempotency and reconciliation.
- [ ] No real charges or payouts until merchant onboarding, provider contracts, refund/cancellation terms, legal approvals, security review and reconciliation acceptance are complete.
- [ ] Booking economics measure average booking value, gross booking value, take rate, processing cost, refunds, support/verification cost, acquisition cost and contribution margin.

### 7. Provider and vendor platform
- [ ] Provider can manage listing details, approved media, menus, verification status and correction requests.
- [ ] Provider can receive/fulfil bookings only after required gates.
- [ ] Provider analytics, customer insights, availability, promotions, payout reports and APIs are later capabilities, not launch blockers unless pilot requires them.
- [ ] Basic listing access does not create premature paywalls that damage supply acquisition.

### 8. Reviews, reputation and safety
- [ ] Reviews are tied to a completed booking or otherwise verified visit where possible.
- [ ] Rating/text/media moderation, reporting and provider response are supported.
- [ ] Safety reports are separate from ordinary reviews and enter an operational queue.
- [ ] Ratings do not imply safety/verification; verification badges do not imply guaranteed experiences.
- [ ] Human investigation, suspension, appeal, reinstatement and audit workflows are operational.

### 9. Media, notifications, support and maps
- [ ] Media objects have owner/subject, type, storage identity, metadata, uploader and moderation state.
- [ ] Editorial content is separate from raw media.
- [ ] Notifications are event-driven and use a shared delivery abstraction.
- [ ] Support is reachable from active bookings and handles payment, booking, vendor, location, safety and refund issues.
- [ ] Privacy-preserving provider/customer communications and auditable support history.
- [ ] Coordinates, city/neighborhood and timezone are structured; route access is one tap from active day.

### 10. Privacy, security, compliance and operations
- [ ] Data minimization, purpose limitation, retention/deletion, access/correction/export/erasure workflows and vendor due diligence.
- [ ] Server-side role and object-level authorization; RLS isolation for every exposed table.
- [ ] Secure evidence storage, malware scanning, retention schedule, access audit and breach response.
- [ ] Legal review for operator establishment, consumer protection, data protection, payments, provider contracts, tax and each market.
- [ ] Verification and support queues, incident escalation, payment reconciliation, refunds and provider re-verification runbooks.
- [ ] Monitoring, alerts, backups, restore drills, dependency/security scans and incident response.

### 11. Go-to-market and proof of product
- [ ] Launch one tightly defined destination first; do not launch everywhere at once.
- [ ] Verify a small, credible supply set and build coherent food days before broad demand acquisition.
- [ ] Distribution via hotels, hostels, tour operators, local creators, destination partners, QR cards and direct digital marketing is measured by bookings, not impressions.
- [ ] Pilot proves a real customer journey with real verified providers: discovery, plan, payment, persistent ticket, stop fulfilment, support, completion, receipt and review.
- [ ] Track completed verified journeys alongside contribution margin, customer/provider satisfaction, trust, fulfilment, cancellations, refunds and repeat usage.

## Phase gates

1. **Foundation and controlled pilot:** identity, roles, food supply, categories, discovery, verification, booking/payment architecture, My Day, ticket, support and basic analytics.
2. **Food product-market learning:** verified inventory, better planning, vendor self-service, menus/media/reviews/receipts/My Days/notifications/routes and operational dashboards.
3. **Second vertical:** experiences reuse the existing platform; refactor any capability that must otherwise be rewritten.
4. **Destination expansion:** repeat supply, verification, partner, content and support playbook across selected Kenyan destinations.
5. **Regional platform:** additional verticals, B2B distribution, partner APIs, personalization and regional payment/market support when economics justify it.
6. **Long-term ecosystem:** trusted coordination layer across travelers, residents, verified businesses, hosts, events and destination partners.

A phase is not complete because code was shipped. It is complete when users complete journeys, providers fulfil them, trust holds and economics improve.

## Reconciliation decisions before final product sign-off

The two companion plans should be treated as related but not perfectly identical:
- The 2026 full plan specifies a NestJS modular backend and TypeORM; current V2 is Next.js App Router + Supabase. Decide whether the V2 stack is an intentional superseding architecture or whether the plan must be amended. Do not rewrite the stack just to match an older document.
- Both plans support a platform-first, food-first product and staged vertical/geographic expansion. The 2026–2030 plan provides the broader roadmap and more detailed vendor, itinerary, My Day and operating model.
- The plans describe a full transactional product. This does not authorize enabling real payments before legal, commercial, operational and security gates pass.
- Market selection, initial destination, provider acquisition, field-agent model, commission and unit-economics assumptions must be validated with actual pilot evidence rather than treated as facts.

## Definition of a finished initial product

The initial product is not a fully expanded Africa-wide marketplace. It is a dependable, controlled food-first journey in one selected destination, using genuine verified supply and proving the complete discover-to-My-Days lifecycle with real users and providers. The platform architecture must make later verticals possible without premature implementation of every future feature.

## Production snapshot — 20 December 2026
- PR #13 is merged as `8040ee5ddefc20c226bf5120f95d435fd3abce4a`; production Vercel deployment is READY.
- Read-only production smoke tests passed for all currently implemented public/auth/member/provider/admin/legal routes. Health endpoint reports production OK. Demo and unpublished detail routes render streamed not-found content without leaking their records.
- No demo records were found in production; no cleanup/deletion was required. The one live account has admin, provider and traveller roles. One approved application has provisioned the `kwa mato` provider workspace; the provider is still draft/unverified and `mutitika food flow` is still draft. There are no bookings, reviews, itineraries, saved places, support/privacy requests or consent receipts.
- Supabase is healthy; leaked-password protection remains a security warning. No signed-in production E2E or payment transaction was attempted. Production checks were read-only.
- Current implemented journeys and remaining gaps are described in the status sections below; full product completion remains gated by real verified supply, booking/fulfilment, offline My Day, field operations, operational security and pilot economics.
