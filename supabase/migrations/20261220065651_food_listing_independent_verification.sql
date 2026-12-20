-- Independent review of provider-supplied food facts. A provider's own claims are never a verification.
create table public.food_listing_verifications (
  listing_id uuid primary key references public.listings(id) on delete cascade,
  status text not null check (status in ('verified','needs_changes','rejected')),
  checks jsonb not null default '{}'::jsonb check (jsonb_typeof(checks) = 'object'),
  review_notes text not null,
  reviewed_by uuid not null references auth.users(id),
  reviewed_at timestamptz not null default now(),
  verified_at timestamptz,
  check ((status = 'verified' and verified_at is not null) or (status <> 'verified' and verified_at is null))
);
alter table public.food_listing_verifications enable row level security;
revoke all on public.food_listing_verifications from anon, authenticated;
grant select on public.food_listing_verifications to authenticated;
create policy food_listing_verifications_admin_read on public.food_listing_verifications
for select to authenticated using (private.is_admin());

-- Providers may edit only descriptive fields. Confirmation metadata is server-controlled.
revoke insert, update, delete on public.food_listing_details from authenticated;
grant insert (listing_id,category,tags,dietary_tags,menu_summary,opening_hours,average_visit_minutes,booking_required,latitude,longitude,price_level,updated_at)
  on public.food_listing_details to authenticated;
grant update (listing_id,category,tags,dietary_tags,menu_summary,opening_hours,average_visit_minutes,booking_required,latitude,longitude,price_level,updated_at)
  on public.food_listing_details to authenticated;

create or replace function private.invalidate_food_listing_verification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (new.category,new.tags,new.dietary_tags,new.menu_summary,new.opening_hours,
      new.average_visit_minutes,new.booking_required,new.latitude,new.longitude,new.price_level)
     is distinct from
     (old.category,old.tags,old.dietary_tags,old.menu_summary,old.opening_hours,
      old.average_visit_minutes,old.booking_required,old.latitude,old.longitude,old.price_level) then
    delete from public.food_listing_verifications where listing_id = old.listing_id;
    new.last_confirmed_at := null;
    update public.listings
      set status='pending_review',published_at=null,review_message='Food details changed and require a fresh independent review.',
          reviewed_at=null,reviewed_by=null,updated_at=now()
      where id=old.listing_id and status='published';
  end if;
  return new;
end;
$$;
revoke all on function private.invalidate_food_listing_verification() from public, anon, authenticated;
drop trigger if exists invalidate_food_listing_verification on public.food_listing_details;
create trigger invalidate_food_listing_verification
before update on public.food_listing_details
for each row execute function private.invalidate_food_listing_verification();

create or replace function public.review_food_listing_details(
  p_listing_id uuid,
  p_decision text,
  p_checks jsonb,
  p_notes text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_listing public.listings%rowtype;
  v_food public.food_listing_details%rowtype;
  v_notes text := nullif(left(btrim(coalesce(p_notes,'')),2000),'');
  v_verified_at timestamptz;
begin
  if v_actor is null or not exists (
    select 1 from public.user_roles ur where ur.user_id=v_actor and ur.role='admin'
  ) then raise exception 'Administrator access is required.' using errcode='42501'; end if;
  if p_decision is null or p_decision not in ('verified','needs_changes','rejected') then
    raise exception 'Choose a valid food-detail review decision.' using errcode='22023';
  end if;
  if v_notes is null then raise exception 'Add review notes and the evidence checked.' using errcode='22023'; end if;
  if p_checks is null or jsonb_typeof(p_checks)<>'object' then
    raise exception 'The independent verification checklist is required.' using errcode='22023';
  end if;
  if p_decision='verified' and not (
    coalesce((p_checks->>'business_identity')::boolean,false)
    and coalesce((p_checks->>'physical_location')::boolean,false)
    and coalesce((p_checks->>'food_menu')::boolean,false)
    and coalesce((p_checks->>'operating_hours')::boolean,false)
    and coalesce((p_checks->>'price_accuracy')::boolean,false)
    and coalesce((p_checks->>'visit_duration')::boolean,false)
    and coalesce((p_checks->>'food_safety')::boolean,false)
  ) then raise exception 'All independent food-supply checks must pass before verification.' using errcode='23514'; end if;

  select * into v_listing from public.listings where id=p_listing_id for update;
  if not found then raise exception 'Listing was not found.' using errcode='P0002'; end if;
  if v_listing.status<>'pending_review' then
    raise exception 'Only a listing awaiting review can receive food-detail verification.' using errcode='23514';
  end if;
  select * into v_food from public.food_listing_details where listing_id=p_listing_id;
  if not found then raise exception 'The provider has not supplied food details.' using errcode='23514'; end if;
  if p_decision='verified' and (
    nullif(btrim(v_listing.city),'') is null
    or nullif(btrim(v_listing.address),'') is null
    or (v_listing.price_from_minor is null and v_food.price_level is null)
  ) then raise exception 'A verified listing needs a confirmed city, street or landmark address and a price or price level.' using errcode='23514'; end if;
  if p_decision='verified' and (
    v_food.latitude is null or v_food.longitude is null
    or length(btrim(coalesce(v_food.menu_summary,'')))<20
    or not (v_food.opening_hours ?& array['mon','tue','wed','thu','fri','sat','sun'])
  ) then raise exception 'A verified food listing needs map coordinates, a useful menu summary and all seven days of opening hours.' using errcode='23514'; end if;

  v_verified_at := case when p_decision='verified' then now() else null end;
  insert into public.food_listing_verifications(listing_id,status,checks,review_notes,reviewed_by,reviewed_at,verified_at)
  values(p_listing_id,p_decision,p_checks,v_notes,v_actor,now(),v_verified_at)
  on conflict(listing_id) do update set status=excluded.status,checks=excluded.checks,review_notes=excluded.review_notes,
    reviewed_by=excluded.reviewed_by,reviewed_at=excluded.reviewed_at,verified_at=excluded.verified_at;

  update public.food_listing_details set last_confirmed_at=v_verified_at,updated_at=now() where listing_id=p_listing_id;
  insert into public.audit_events(actor_user_id,action,entity_type,entity_id,metadata)
  values(v_actor,'food_listing.details_reviewed','listing',p_listing_id::text,
    jsonb_build_object('decision',p_decision,'checks',p_checks,'notes',v_notes));
  return p_decision;
end;
$$;
revoke all on function public.review_food_listing_details(uuid,text,jsonb,text) from public, anon;
grant execute on function public.review_food_listing_details(uuid,text,jsonb,text) to authenticated;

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
    select 1 from public.user_roles ur where ur.user_id=v_actor_id and ur.role='admin'
  ) then raise exception 'Administrator access is required.' using errcode='42501'; end if;
  if p_decision is null or p_decision not in ('publish','needs_changes','reject') then
    raise exception 'Invalid listing review decision.' using errcode='22023';
  end if;
  if p_decision in ('needs_changes','reject') and v_message is null then
    raise exception 'Add a message explaining the requested changes or rejection.' using errcode='22023';
  end if;
  select * into v_listing from public.listings where id=p_listing_id for update;
  if not found then raise exception 'Listing was not found.' using errcode='P0002'; end if;
  if v_listing.status<>'pending_review' then
    raise exception 'Only listings awaiting review can be moderated.' using errcode='23514';
  end if;
  select * into v_provider from public.providers where id=v_listing.provider_id;
  if not found then raise exception 'The listing provider could not be found.' using errcode='23503'; end if;
  if p_decision='publish' then
    if v_provider.status<>'verified' or v_provider.verified_at is null
      or v_provider.verification_status<>'verified'
      or v_provider.verification_expires_at is null or v_provider.verification_expires_at<=now()
      or v_provider.compliance_status<>'clear' then
      raise exception 'Current provider verification and clear compliance are required.' using errcode='23514';
    end if;
    if not exists(select 1 from public.food_listing_verifications fv where fv.listing_id=p_listing_id and fv.status='verified' and fv.verified_at>now()-interval '180 days') then
      raise exception 'Food details must pass independent review before publication.' using errcode='23514';
    end if;
    v_next_status:='published';v_published_at:=now();
  elsif p_decision='needs_changes' then
    v_next_status:='needs_changes';v_published_at:=null;
  else
    v_next_status:='rejected';v_published_at:=null;
  end if;
  update public.listings set status=v_next_status,published_at=v_published_at,review_message=v_message,
    reviewed_at=now(),reviewed_by=v_actor_id,updated_at=now() where id=p_listing_id;
  insert into public.audit_events(actor_user_id,action,entity_type,entity_id,metadata)
  values(v_actor_id,case p_decision when 'publish' then 'listing.published' when 'needs_changes' then 'listing.changes_requested' else 'listing.rejected' end,
    'listing',p_listing_id::text,jsonb_build_object('provider_id',v_listing.provider_id,'previous_status',v_listing.status,'new_status',v_next_status,'review_message',v_message));
  return v_next_status;
end;
$function$;
revoke all on function private.moderate_provider_listing(uuid,text,text) from public,anon;
grant execute on function private.moderate_provider_listing(uuid,text,text) to authenticated;
