# ZOVELI demo fixtures

This directory is reserved for synthetic, deterministic test fixtures.

**Safety:** These fixtures must only run against an isolated local or preview Supabase environment. Never execute seed scripts against `ynnddaqxsykfmpvxcuxz` production. Never put real identity documents, provider records, contact details or secrets here.

Use the plan in [demo-and-launch-roadmap.md](../../docs/demo-and-launch-roadmap.md). Demo fixtures must be marked `is_demo=true`, carry conspicuous DEMO labels, and be excluded from public production queries. Auth test accounts must be created only in the isolated environment. The current project does not expose a safe Auth-admin account creation capability through its connected tools, so no synthetic login accounts or password credentials have been created.

Before adding seed SQL, verify all required table constraints, triggers, RLS and storage policies against a clean isolated database. Seed data must be idempotent and resettable by fixture namespace/IDs only.
