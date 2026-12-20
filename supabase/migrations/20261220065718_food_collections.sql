create table public.food_collections (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title text not null check (length(btrim(title)) between 3 and 100),
  description text check (description is null or length(description)<=500),
  status text not null default 'draft' check (status in ('draft','published','archived')),
  sort_order integer not null default 0 check (sort_order between 0 and 10000),
  created_by uuid references auth.users(id) on delete set null,
  published_at timestamptz,
  published_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status='published' and published_at is not null) or (status<>'published' and published_at is null))
);
create table public.food_collection_items (
  collection_id uuid not null references public.food_collections(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete cascade,
  sort_order integer not null default 0 check (sort_order between 0 and 10000),
  created_at timestamptz not null default now(),
  primary key(collection_id,listing_id)
);
create index food_collections_public_order_idx on public.food_collections(status,sort_order);
create index food_collection_items_listing_idx on public.food_collection_items(listing_id);
alter table public.food_collections enable row level security;
alter table public.food_collection_items enable row level security;
revoke all on public.food_collections,public.food_collection_items from public,anon;
grant select on public.food_collections,public.food_collection_items to anon,authenticated;
grant insert,update,delete on public.food_collections,public.food_collection_items to authenticated;
create policy food_collections_public_read on public.food_collections
for select to anon,authenticated using (status='published');
create policy food_collections_admin_manage on public.food_collections
for all to authenticated using (private.is_admin()) with check (private.is_admin());
create policy food_collection_items_public_read on public.food_collection_items
for select to anon,authenticated
using (
  exists(select 1 from public.food_collections c where c.id=collection_id and c.status='published')
  and private.food_listing_publicly_eligible(listing_id)
);
create policy food_collection_items_admin_manage on public.food_collection_items
for all to authenticated using (private.is_admin()) with check (private.is_admin());

create or replace function public.save_food_collection(
  p_collection_id uuid,
  p_title text,
  p_slug text,
  p_description text,
  p_status text,
  p_sort_order integer
)
returns uuid
language plpgsql
security definer
set search_path=''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_id uuid := p_collection_id;
  v_status text := coalesce(p_status,'draft');
  v_title text := left(btrim(coalesce(p_title,'')),100);
  v_slug text := left(lower(btrim(coalesce(p_slug,''))),120);
  v_description text := nullif(left(btrim(coalesce(p_description,'')),500),'');
  v_order integer := coalesce(p_sort_order,0);
begin
  if v_actor is null or not exists(select 1 from public.user_roles where user_id=v_actor and role='admin') then
    raise exception 'Administrator access is required.' using errcode='42501';
  end if;
  if length(v_title)<3 or v_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' or v_status not in ('draft','published','archived') or v_order<0 or v_order>10000 then
    raise exception 'Check the collection title, URL slug, status and order.' using errcode='22023';
  end if;
  if v_status='published' and not exists(
    select 1 from public.food_collection_items i where i.collection_id=v_id and private.food_listing_publicly_eligible(i.listing_id)
  ) then raise exception 'A collection needs at least one currently eligible food place before publication.' using errcode='23514'; end if;
  if v_id is null then
    insert into public.food_collections(slug,title,description,status,sort_order,created_by,published_at,published_by)
    values(v_slug,v_title,v_description,v_status,v_order,v_actor,case when v_status='published' then now() end,case when v_status='published' then v_actor end)
    returning id into v_id;
  else
    update public.food_collections set slug=v_slug,title=v_title,description=v_description,status=v_status,sort_order=v_order,
      published_at=case when v_status='published' then coalesce(published_at,now()) else null end,
      published_by=case when v_status='published' then coalesce(published_by,v_actor) else null end,updated_at=now()
    where id=v_id;
    if not found then raise exception 'Collection was not found.' using errcode='P0002'; end if;
  end if;
  return v_id;
end;
$$;
revoke all on function public.save_food_collection(uuid,text,text,text,text,integer) from public,anon;
grant execute on function public.save_food_collection(uuid,text,text,text,text,integer) to authenticated;

create or replace function public.add_food_collection_item(p_collection_id uuid,p_listing_id uuid,p_sort_order integer default 0)
returns void
language plpgsql
security definer
set search_path=''
as $$
declare v_actor uuid := (select auth.uid());
begin
  if v_actor is null or not exists(select 1 from public.user_roles where user_id=v_actor and role='admin') then
    raise exception 'Administrator access is required.' using errcode='42501';
  end if;
  if not exists(select 1 from public.food_collections where id=p_collection_id) then raise exception 'Collection was not found.' using errcode='P0002'; end if;
  if not private.food_listing_publicly_eligible(p_listing_id) then raise exception 'Only currently eligible published food places can be curated.' using errcode='23514'; end if;
  insert into public.food_collection_items(collection_id,listing_id,sort_order)
  values(p_collection_id,p_listing_id,greatest(0,least(coalesce(p_sort_order,0),10000)))
  on conflict(collection_id,listing_id) do update set sort_order=excluded.sort_order;
end;
$$;
revoke all on function public.add_food_collection_item(uuid,uuid,integer) from public,anon;
grant execute on function public.add_food_collection_item(uuid,uuid,integer) to authenticated;
