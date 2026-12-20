-- Schema-only reconstruction of the original V2 platform baseline.
-- Recovered from the live V2 catalog on 2026-12-20.
-- No production rows, Auth identities, Storage objects, secrets or environment
-- values are included. This version already exists in hosted migration history;
-- use it for local clean resets, not as a new production migration.

create schema if not exists extensions;
create schema if not exists private;
create extension if not exists pgcrypto with schema extensions;

create table public.profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 email text, display_name text not null default '', avatar_path text,
 locale text not null default 'en', timezone text not null default 'UTC',
 country_code char(2), created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table public.user_roles (
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null check(role in ('traveller','provider','admin','support')),
 granted_by uuid references auth.users(id), granted_at timestamptz not null default now(),
 primary key(user_id,role)
);
create table public.providers (
 id uuid primary key default gen_random_uuid(), legal_name text not null,
 public_name text not null, country_code char(2) not null, region text, city text,
 contact_email text, contact_phone text,
 status text not null default 'draft' check(status in ('draft','pending_review','verified','suspended','rejected')),
 verified_at timestamptz, created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table public.provider_memberships (
 provider_id uuid not null references public.providers(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 membership_role text not null default 'owner' check(membership_role in ('owner','manager','staff')),
 created_at timestamptz not null default now(), primary key(provider_id,user_id)
);
create table public.listings (
 id uuid primary key default gen_random_uuid(),
 provider_id uuid not null references public.providers(id) on delete restrict,
 slug text not null unique, title text not null, vertical text not null default 'food',
 description text, country_code char(2) not null, region text, city text, address text,
 currency char(3) not null, price_from_minor bigint check(price_from_minor is null or price_from_minor>=0),
 status text not null default 'draft' check(status in ('draft','pending_review','published','hidden','archived')),
 is_demo boolean not null default false, published_at timestamptz,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 constraint listings_publication_timestamp_check check(
  (status='published' and published_at is not null) or
  (status<>'published' and published_at is null)
 )
);
create table public.itineraries (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 title text not null default 'My day', service_date date,
 currency char(3) not null default 'KES',
 status text not null default 'draft' check(status in ('draft','checkout','booked','archived')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.itinerary_items (
 id uuid primary key default gen_random_uuid(),
 itinerary_id uuid not null references public.itineraries(id) on delete cascade,
 listing_id uuid not null references public.listings(id) on delete restrict,
 "position" integer not null check("position">=0),
 quantity integer not null default 1 check(quantity between 1 and 30),
 note text, created_at timestamptz not null default now(),
 unique(itinerary_id,listing_id), unique(itinerary_id,"position")
);
create table public.saved_places (
 user_id uuid not null references auth.users(id) on delete cascade,
 listing_id uuid not null references public.listings(id) on delete cascade,
 created_at timestamptz not null default now(), primary key(user_id,listing_id)
);
create table public.bookings (
 id uuid primary key default gen_random_uuid(), booking_reference text not null unique,
 user_id uuid not null references auth.users(id) on delete restrict,
 itinerary_id uuid references public.itineraries(id) on delete set null,
 status text not null default 'pending_payment' check(status in ('pending_payment','confirmed','in_progress','completed','cancelled','refund_pending','refunded')),
 currency char(3) not null, subtotal_minor bigint not null check(subtotal_minor>=0),
 fee_minor bigint not null check(fee_minor>=0), total_minor bigint not null check(total_minor>=0),
 service_date date, terms_version text not null,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check(total_minor=subtotal_minor+fee_minor)
);
create table public.booking_items (
 id uuid primary key default gen_random_uuid(),
 booking_id uuid not null references public.bookings(id) on delete restrict,
 listing_id uuid not null references public.listings(id) on delete restrict,
 provider_id uuid not null references public.providers(id) on delete restrict,
 title_snapshot text not null, quantity integer not null check(quantity between 1 and 30),
 unit_price_minor bigint not null check(unit_price_minor>=0),
 line_total_minor bigint not null check(line_total_minor>=0),
 created_at timestamptz not null default now(),
 check(line_total_minor=quantity*unit_price_minor)
);
create table public.payment_attempts (
 id uuid primary key default gen_random_uuid(),
 booking_id uuid not null references public.bookings(id) on delete restrict,
 provider text not null, provider_reference text,
 status text not null default 'initiated' check(status in ('initiated','pending','confirmed','failed','reversed','refunded')),
 amount_minor bigint not null check(amount_minor>=0), currency char(3) not null,
 idempotency_key text not null unique, confirmed_at timestamptz,
 created_at timestamptz not null default now()
);
create table public.reviews (
 id uuid primary key default gen_random_uuid(),
 booking_item_id uuid not null unique references public.booking_items(id) on delete restrict,
 user_id uuid not null references auth.users(id) on delete restrict,
 listing_id uuid not null references public.listings(id) on delete restrict,
 rating smallint not null check(rating between 1 and 5), body text,
 status text not null default 'pending' check(status in ('pending','published','hidden','rejected')),
 created_at timestamptz not null default now()
);
create table public.consent_receipts (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 purpose text not null check(purpose in ('essential','analytics','marketing','personalisation')),
 granted boolean not null, notice_version text not null,
 captured_at timestamptz not null default now(), withdrawn_at timestamptz
);
create table public.privacy_requests (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete restrict,
 request_type text not null check(request_type in ('access','export','rectification','erasure','objection','restriction','portability','complaint')),
 details text, status text not null default 'received' check(status in ('received','verifying','in_progress','completed','denied')),
 created_at timestamptz not null default now(), resolved_at timestamptz
);
create table public.support_cases (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete restrict,
 booking_id uuid references public.bookings(id) on delete restrict,
 category text not null, subject text not null, message text not null,
 status text not null default 'open' check(status in ('open','in_progress','resolved','closed')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.audit_events (
 id bigint generated always as identity primary key,
 actor_user_id uuid references auth.users(id) on delete set null,
 action text not null, entity_type text not null, entity_id text,
 metadata jsonb not null default '{}'::jsonb, created_at timestamptz not null default now()
);

create index audit_events_created_idx on public.audit_events(created_at desc);
create index audit_events_actor_id_idx on public.audit_events(actor_user_id);
create index booking_items_provider_idx on public.booking_items(provider_id);
create index booking_items_booking_id_idx on public.booking_items(booking_id);
create index booking_items_listing_id_idx on public.booking_items(listing_id);
create index bookings_user_status_idx on public.bookings(user_id,status,created_at desc);
create index bookings_itinerary_id_idx on public.bookings(itinerary_id);
create index consent_receipts_user_id_idx on public.consent_receipts(user_id);
create index itineraries_user_id_idx on public.itineraries(user_id);
create index itinerary_items_itinerary_idx on public.itinerary_items(itinerary_id,"position");
create index itinerary_items_listing_id_idx on public.itinerary_items(listing_id);
create index listings_public_discovery_idx on public.listings(country_code,city,vertical,status);
create index listings_provider_id_idx on public.listings(provider_id);
create index payment_attempts_booking_id_idx on public.payment_attempts(booking_id);
create index privacy_requests_user_id_idx on public.privacy_requests(user_id);
create index profiles_updated_idx on public.profiles(updated_at desc);
create index provider_memberships_user_idx on public.provider_memberships(user_id);
create index provider_memberships_provider_user_idx on public.provider_memberships(provider_id,user_id);
create index providers_status_country_idx on public.providers(status,country_code);
create index reviews_user_listing_idx on public.reviews(user_id,listing_id);
create index reviews_listing_id_idx on public.reviews(listing_id);
create index saved_places_listing_id_idx on public.saved_places(listing_id);
create index support_cases_user_idx on public.support_cases(user_id,created_at desc);
create index support_cases_booking_id_idx on public.support_cases(booking_id);

create or replace function private.has_app_role(required_role text)
returns boolean language sql stable security definer set search_path=''
as $function$ select exists(select 1 from public.user_roles ur where ur.user_id=(select auth.uid()) and ur.role=required_role); $function$;
create or replace function private.is_provider_member(target_provider_id uuid)
returns boolean language sql stable security definer set search_path=''
as $function$ select exists(select 1 from public.provider_memberships pm where pm.provider_id=target_provider_id and pm.user_id=(select auth.uid())); $function$;
revoke all on function private.has_app_role(text) from public,anon;
revoke all on function private.is_provider_member(uuid) from public,anon;
grant usage on schema private to anon,authenticated;
grant execute on function private.has_app_role(text),private.is_provider_member(uuid) to anon,authenticated;

create or replace function public.handle_new_zoveliv2_user()
returns trigger language plpgsql security definer set search_path=''
as $function$
begin
 insert into public.profiles(user_id,email,display_name) values(new.id,new.email,coalesce(new.raw_user_meta_data->>'display_name','')) on conflict(user_id) do nothing;
 insert into public.user_roles(user_id,role) values(new.id,'traveller') on conflict do nothing;
 return new;
end;
$function$;
drop trigger if exists on_auth_user_created_zoveliv2 on auth.users;
create trigger on_auth_user_created_zoveliv2 after insert on auth.users for each row execute function public.handle_new_zoveliv2_user();

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.providers enable row level security;
alter table public.provider_memberships enable row level security;
alter table public.listings enable row level security;
alter table public.itineraries enable row level security;
alter table public.itinerary_items enable row level security;
alter table public.saved_places enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_items enable row level security;
alter table public.payment_attempts enable row level security;
alter table public.reviews enable row level security;
alter table public.consent_receipts enable row level security;
alter table public.privacy_requests enable row level security;
alter table public.support_cases enable row level security;
alter table public.audit_events enable row level security;

create policy profiles_select_own on public.profiles for select to authenticated using(user_id=(select auth.uid()));
create policy profiles_update_own on public.profiles for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy roles_select_self_or_admin on public.user_roles for select to authenticated using(user_id=(select auth.uid()) or private.has_app_role('admin'));
create policy providers_public_verified on public.providers for select to anon,authenticated using(status='verified' or private.has_app_role('admin') or private.is_provider_member(id));
create policy memberships_select_scoped on public.provider_memberships for select to authenticated using(user_id=(select auth.uid()) or private.has_app_role('admin') or private.is_provider_member(provider_id));
create policy listings_public_published on public.listings for select to anon,authenticated using((status='published' and is_demo=false) or private.has_app_role('admin') or private.is_provider_member(provider_id));
create policy itineraries_select_own on public.itineraries for select to authenticated using(user_id=(select auth.uid()));
create policy itineraries_insert_own on public.itineraries for insert to authenticated with check(user_id=(select auth.uid()));
create policy itineraries_update_own on public.itineraries for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy itineraries_delete_own on public.itineraries for delete to authenticated using(user_id=(select auth.uid()));
create policy itinerary_items_select_owner on public.itinerary_items for select to authenticated using(exists(select 1 from public.itineraries i where i.id=itinerary_id and i.user_id=(select auth.uid())));
create policy itinerary_items_insert_owner on public.itinerary_items for insert to authenticated with check(exists(select 1 from public.itineraries i where i.id=itinerary_id and i.user_id=(select auth.uid())));
create policy itinerary_items_update_owner on public.itinerary_items for update to authenticated using(exists(select 1 from public.itineraries i where i.id=itinerary_id and i.user_id=(select auth.uid()))) with check(exists(select 1 from public.itineraries i where i.id=itinerary_id and i.user_id=(select auth.uid())));
create policy itinerary_items_delete_owner on public.itinerary_items for delete to authenticated using(exists(select 1 from public.itineraries i where i.id=itinerary_id and i.user_id=(select auth.uid())));
create policy saved_select_own on public.saved_places for select to authenticated using(user_id=(select auth.uid()));
create policy saved_insert_own on public.saved_places for insert to authenticated with check(user_id=(select auth.uid()));
create policy saved_delete_own on public.saved_places for delete to authenticated using(user_id=(select auth.uid()));
create policy bookings_select_owner_or_admin on public.bookings for select to authenticated using(user_id=(select auth.uid()) or private.has_app_role('admin'));
create policy booking_items_select_scope on public.booking_items for select to authenticated using(exists(select 1 from public.bookings b where b.id=booking_id and b.user_id=(select auth.uid())) or private.is_provider_member(provider_id) or private.has_app_role('admin'));
create policy payments_select_owner_or_admin on public.payment_attempts for select to authenticated using(exists(select 1 from public.bookings b where b.id=booking_id and b.user_id=(select auth.uid())) or private.has_app_role('admin'));
create policy reviews_public_published on public.reviews for select to anon,authenticated using(status='published' or user_id=(select auth.uid()) or private.has_app_role('admin'));
create policy reviews_insert_own_completed on public.reviews for insert to authenticated with check(user_id=(select auth.uid()) and status='pending' and exists(select 1 from public.booking_items bi join public.bookings b on b.id=bi.booking_id where bi.id=booking_item_id and bi.listing_id=listing_id and b.user_id=(select auth.uid()) and b.status='completed'));
create policy consent_select_own on public.consent_receipts for select to authenticated using(user_id=(select auth.uid()));
create policy consent_insert_own on public.consent_receipts for insert to authenticated with check(user_id=(select auth.uid()));
create policy privacy_requests_select_own on public.privacy_requests for select to authenticated using(user_id=(select auth.uid()) or private.has_app_role('admin'));
create policy privacy_requests_insert_own on public.privacy_requests for insert to authenticated with check(user_id=(select auth.uid()) and status='received' and resolved_at is null);
create policy support_select_own_or_admin on public.support_cases for select to authenticated using(user_id=(select auth.uid()) or private.has_app_role('admin'));
create policy support_insert_own on public.support_cases for insert to authenticated with check(user_id=(select auth.uid()) and status='open' and (booking_id is null or exists(select 1 from public.bookings b where b.id=booking_id and b.user_id=(select auth.uid()))));
create policy audit_admin_read on public.audit_events for select to authenticated using(private.has_app_role('admin'));

grant usage on schema public to anon,authenticated;
grant select on public.providers,public.listings,public.reviews to anon,authenticated;
grant select,update on public.profiles to authenticated;
grant select on public.user_roles,public.provider_memberships,public.itineraries,public.itinerary_items,public.saved_places,public.bookings,public.booking_items,public.payment_attempts,public.reviews,public.consent_receipts,public.privacy_requests,public.support_cases,public.audit_events to authenticated;
grant insert,update,delete on public.itineraries,public.itinerary_items,public.saved_places to authenticated;
grant insert on public.consent_receipts,public.privacy_requests,public.support_cases,public.reviews to authenticated;
