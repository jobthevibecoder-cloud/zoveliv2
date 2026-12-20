alter table public.listings
  add column if not exists review_message text,
  add column if not exists reviewed_at timestamptz,
  add column if not exists reviewed_by uuid references auth.users(id) on delete set null;

alter table public.listings
  drop constraint if exists listings_status_check;
alter table public.listings
  add constraint listings_status_check
  check (status = any (array[
    'draft'::text,
    'pending_review'::text,
    'published'::text,
    'needs_changes'::text,
    'rejected'::text,
    'hidden'::text,
    'archived'::text
  ]));

alter table public.listings
  drop constraint if exists listings_publication_timestamp_check;
alter table public.listings
  add constraint listings_publication_timestamp_check
  check (
    (status = 'published' and published_at is not null)
    or
    (status <> 'published' and published_at is null)
  );

create or replace function private.clear_listing_review_on_resubmit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if new.status = 'pending_review'
     and old.status in ('needs_changes', 'rejected', 'hidden')
     and (select auth.uid()) is not null
     and exists (
       select 1
       from public.provider_memberships pm
       where pm.provider_id = new.provider_id
         and pm.user_id = (select auth.uid())
         and pm.membership_role in ('owner', 'manager')
     )
  then
    new.review_message := null;
    new.reviewed_at := null;
    new.reviewed_by := null;
  end if;
  return new;
end;
$function$;

revoke all on function private.clear_listing_review_on_resubmit() from public, anon, authenticated;

drop trigger if exists clear_listing_review_on_resubmit on public.listings;
create trigger clear_listing_review_on_resubmit
before update of status on public.listings
for each row execute function private.clear_listing_review_on_resubmit();

create or replace function private.moderate_provider_listing(
  p_listing_id uuid,
  p_decision text,
  p_review_message text
)
returns text
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor_id uuid := (select auth.uid());
  v_listing public.listings%rowtype;
  v_provider public.providers%rowtype;
  v_next_status text;
  v_published_at timestamptz;
  v_message text := nullif(left(btrim(coalesce(p_review_message, '')), 1000), '');
begin
  if v_actor_id is null or not exists (
    select 1 from public.user_roles ur
    where ur.user_id = v_actor_id and ur.role = 'admin'
  ) then
    raise exception 'Administrator access is required.'
      using errcode = '42501';
  end if;

  if p_decision is null or p_decision not in ('publish', 'needs_changes', 'reject') then
    raise exception 'Invalid listing review decision.'
      using errcode = '22023';
  end if;

  if p_decision in ('needs_changes', 'reject') and v_message is null then
    raise exception 'Add a message explaining the requested changes or rejection.'
      using errcode = '22023';
  end if;

  select *
  into v_listing
  from public.listings l
  where l.id = p_listing_id
  for update;

  if not found then
    raise exception 'Listing was not found.'
      using errcode = 'P0002';
  end if;

  if v_listing.status <> 'pending_review' then
    raise exception 'Only listings awaiting review can be moderated.'
      using errcode = '23514';
  end if;

  select *
  into v_provider
  from public.providers p
  where p.id = v_listing.provider_id;

  if not found then
    raise exception 'The listing provider could not be found.'
      using errcode = '23503';
  end if;

  if p_decision = 'publish' then
    if v_provider.status <> 'verified' or v_provider.verified_at is null then
      raise exception 'The provider must be verified before this listing can be published.'
        using errcode = '23514';
    end if;
    v_next_status := 'published';
    v_published_at := now();
  elsif p_decision = 'needs_changes' then
    v_next_status := 'needs_changes';
    v_published_at := null;
  else
    v_next_status := 'rejected';
    v_published_at := null;
  end if;

  update public.listings
  set status = v_next_status,
      published_at = v_published_at,
      review_message = v_message,
      reviewed_at = now(),
      reviewed_by = v_actor_id,
      updated_at = now()
  where id = p_listing_id;

  insert into public.audit_events(actor_user_id, action, entity_type, entity_id, metadata)
  values (
    v_actor_id,
    case p_decision
      when 'publish' then 'listing.published'
      when 'needs_changes' then 'listing.changes_requested'
      else 'listing.rejected'
    end,
    'listing',
    p_listing_id::text,
    jsonb_build_object(
      'provider_id', v_listing.provider_id,
      'previous_status', v_listing.status,
      'new_status', v_next_status,
      'review_message', v_message
    )
  );

  return v_next_status;
end;
$function$;

revoke all on function private.moderate_provider_listing(uuid, text, text) from public, anon;
grant execute on function private.moderate_provider_listing(uuid, text, text) to authenticated;

create or replace function public.moderate_provider_listing(
  p_listing_id uuid,
  p_decision text,
  p_review_message text default null
)
returns text
language sql
security invoker
set search_path = ''
as $function$
  select private.moderate_provider_listing(p_listing_id, p_decision, p_review_message);
$function$;

revoke all on function public.moderate_provider_listing(uuid, text, text) from public, anon;
grant execute on function public.moderate_provider_listing(uuid, text, text) to authenticated;
