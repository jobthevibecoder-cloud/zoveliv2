-- Food discovery and day-planning foundations. No production rows or demo records are created.
alter table public.itineraries
  add column if not exists start_location text,
  add column if not exists start_time time not null default '09:00',
  add column if not exists available_minutes integer not null default 480 check (available_minutes between 30 and 1440),
  add column if not exists budget_minor bigint check (budget_minor is null or budget_minor >= 0),
  add column if not exists travel_buffer_minutes integer not null default 15 check (travel_buffer_minutes between 0 and 180),
  add column if not exists travel_mode text not null default 'walking' check (travel_mode in ('walking','cycling','driving','public_transport')),
  add column if not exists walking_tolerance text not null default 'moderate' check (walking_tolerance in ('low','moderate','high')),
  add column if not exists interests text[] not null default '{}';

alter table public.itinerary_items
  add column if not exists duration_minutes integer check (duration_minutes is null or duration_minutes between 5 and 600),
  add column if not exists planned_cost_minor bigint check (planned_cost_minor is null or planned_cost_minor >= 0),
  add column if not exists booking_required boolean not null default false,
  add column if not exists stop_status text not null default 'planned' check (stop_status in ('planned','ready','current','fulfilled','problem'));

create table public.food_listing_details (
  listing_id uuid primary key references public.listings(id) on delete cascade,
  category text not null check (category in ('street_food','restaurant','cafe','bakery','market','food_experience','local_specialty')),
  tags text[] not null default '{}',
  dietary_tags text[] not null default '{}',
  menu_summary text,
  opening_hours jsonb not null default '{}'::jsonb check (jsonb_typeof(opening_hours) = 'object'),
  average_visit_minutes integer not null default 60 check (average_visit_minutes between 10 and 360),
  booking_required boolean not null default false,
  latitude numeric(9,6) check (latitude is null or latitude between -90 and 90),
  longitude numeric(9,6) check (longitude is null or longitude between -180 and 180),
  price_level smallint check (price_level is null or price_level between 1 and 4),
  last_confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((latitude is null) = (longitude is null))
);
create index food_listing_details_category_idx on public.food_listing_details(category);
create index food_listing_details_price_level_idx on public.food_listing_details(price_level);
create index food_listing_details_tags_idx on public.food_listing_details using gin(tags);
create index food_listing_details_dietary_tags_idx on public.food_listing_details using gin(dietary_tags);

alter table public.food_listing_details enable row level security;
revoke all on public.food_listing_details from anon, authenticated;
grant select on public.food_listing_details to anon, authenticated;
grant insert, update, delete on public.food_listing_details to authenticated;

create policy food_details_select_public on public.food_listing_details
for select to anon, authenticated
using (
  exists (
    select 1 from public.listings l join public.providers p on p.id=l.provider_id
    where l.id=listing_id and l.status='published' and l.is_demo=false
      and p.status='verified' and p.verification_status='verified'
      and p.verification_expires_at>now() and p.compliance_status='clear'
  )
);
create policy food_details_select_provider on public.food_listing_details
for select to authenticated
using (
  private.is_admin()
  or exists (select 1 from public.listings l where l.id=listing_id and private.can_manage_provider(l.provider_id))
);

create policy food_details_insert_provider on public.food_listing_details
for insert to authenticated
with check (
  private.is_admin()
  or exists (select 1 from public.listings l where l.id = listing_id and private.can_manage_provider(l.provider_id))
);
create policy food_details_update_provider on public.food_listing_details
for update to authenticated
using (
  private.is_admin()
  or exists (select 1 from public.listings l where l.id = listing_id and private.can_manage_provider(l.provider_id))
)
with check (
  private.is_admin()
  or exists (select 1 from public.listings l where l.id = listing_id and private.can_manage_provider(l.provider_id))
);
create policy food_details_delete_provider on public.food_listing_details
for delete to authenticated
using (
  private.is_admin()
  or exists (select 1 from public.listings l where l.id = listing_id and private.can_manage_provider(l.provider_id))
);

-- Reserved local demo identities can inspect synthetic listings in the isolated local test stack.
-- There are no demo identities or demo rows in production; public discovery still filters is_demo=false.
create policy local_demo_users_read_demo_listings on public.listings
for select to authenticated
using (is_demo = true and coalesce((select auth.jwt()->>'email'),'') like '%@demo.zoveli.invalid');

create policy local_demo_users_read_demo_food_details on public.food_listing_details
for select to authenticated
using (
  exists (
    select 1 from public.listings l
    where l.id = listing_id and l.is_demo = true
      and coalesce((select auth.jwt()->>'email'),'') like '%@demo.zoveli.invalid'
  )
);

create or replace function public.move_itinerary_stop(p_itinerary_id uuid, p_item_id uuid, p_direction text)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_position integer;
  v_neighbour_id uuid;
  v_neighbour_position integer;
  v_temp_position integer;
begin
  if v_user is null then raise exception 'Sign in required.' using errcode = '42501'; end if;
  if p_direction not in ('up','down') then raise exception 'Invalid direction.' using errcode = '22023'; end if;
  select ii."position" into v_position
  from public.itinerary_items ii
  join public.itineraries i on i.id = ii.itinerary_id
  where ii.id = p_item_id and ii.itinerary_id = p_itinerary_id and i.user_id = v_user
  for update of ii;
  if not found then raise exception 'Stop not found in your day.' using errcode = 'P0002'; end if;

  if p_direction = 'up' then
    select ii.id, ii."position" into v_neighbour_id, v_neighbour_position
    from public.itinerary_items ii
    where ii.itinerary_id = p_itinerary_id and ii."position" < v_position
    order by ii."position" desc limit 1 for update;
  else
    select ii.id, ii."position" into v_neighbour_id, v_neighbour_position
    from public.itinerary_items ii
    where ii.itinerary_id = p_itinerary_id and ii."position" > v_position
    order by ii."position" asc limit 1 for update;
  end if;
  if v_neighbour_id is null then return; end if;

  select coalesce(max("position"),0) + 1 into v_temp_position
  from public.itinerary_items where itinerary_id = p_itinerary_id;
  update public.itinerary_items set "position" = v_temp_position where id = p_item_id;
  update public.itinerary_items set "position" = v_position where id = v_neighbour_id;
  update public.itinerary_items set "position" = v_neighbour_position where id = p_item_id;
end;
$$;
revoke all on function public.move_itinerary_stop(uuid,uuid,text) from public, anon;
grant execute on function public.move_itinerary_stop(uuid,uuid,text) to authenticated;
