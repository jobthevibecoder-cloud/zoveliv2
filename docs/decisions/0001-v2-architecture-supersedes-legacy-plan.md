# ADR 0001 — V2 architecture supersedes the legacy implementation plan

Status: Accepted by project owner, 20 December 2026.

ZOVELI V2 is the authoritative implementation and intentionally supersedes the earlier NestJS/TypeORM implementation plan. The business plan remains authoritative for product vision, operating model, customer journey, economics and launch gates; it is not a mandate to recreate the previous technical stack.

V2 stack: Next.js App Router, React, TypeScript, Supabase Auth/Postgres/RLS/Storage, and Vercel. Keep a modular domain structure and provider-neutral boundaries. Do not migrate to NestJS/TypeORM or mix legacy code, data, credentials or deployments unless the owner later approves a separate architecture decision based on a demonstrated need.

The acceptance checklist is evaluated against V2 capabilities and business outcomes, not parity with the legacy implementation. All future schema changes must be versioned, reproducible and locally testable. Payments and payouts remain disabled until legal, operational, processor, security and reconciliation gates pass.
