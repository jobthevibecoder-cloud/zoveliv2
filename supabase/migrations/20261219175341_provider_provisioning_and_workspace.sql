alter table public.provider_applications
  add column if not exists provider_id uuid references public.providers(id) on delete restrict,
  add column if not exists provisioned_at timestamptz,
  add column if not exists provisioned_by uuid references auth.users(id) on delete set null;

create unique index if not exists provider_applications_provider_id_key
  on public.provider_applications(provider_id)
  where provider_id is not null;

alter table public.provider_applications
  drop constraint if exists provider_applications_provision_metadata_check;
alter table public.provider_applications
  add constraint provider_applications_provision_metadata_check
  check (
    (provider_id is null and provisioned_at is null and provisioned_by is null)
    or
    (provider_id is not null and provisioned_at is not null and provisioned_by is not null)
  );

create or replace function private.can_manage_provider(target_provider_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select
    (select auth.uid()) is not null
    and (
      exists (
        select 1
        from public.provider_memberships pm
        where pm.provider_id = target_provider_id
          and pm.user_id = (select auth.uid())
          and pm.membership_role in ('owner', 'manager')
      )
      or exists (
        select 1
        from public.user_roles ur
        where ur.user_id = (select auth.uid())
          and ur.role = 'admin'
      )
    );
$function$;

revoke all on function private.can_manage_provider(uuid) from public, anon;
grant execute on function private.can_manage_provider(uuid) to authenticated;

drop policy if exists providers_manager_update on public.providers;
create policy providers_manager_update
  on public.providers
  for update
  to authenticated
  using ((select private.can_manage_provider(id)))
  with check ((select private.can_manage_provider(id)));

grant update (legal_name, public_name, region, city, contact_email, contact_phone)
  on public.providers to authenticated;

drop policy if exists listings_provider_insert on public.listings;
create policy listings_provider_insert
  on public.listings
  for insert
  to authenticated
  with check (
    (select private.can_manage_provider(provider_id))
    and status in ('draft', 'pending_review')
    and is_demo = false
    and published_at is null
    and vertical = 'food'
    and exists (
      select 1 from public.providers p
      where p.id = provider_id
        and p.country_code = country_code
        and p.status not in ('suspended', 'rejected')
    )
  );

drop policy if exists listings_provider_update on public.listings;
create policy listings_provider_update
  on public.listings
  for update
  to authenticated
  using ((select private.can_manage_provider(provider_id)))
  with check (
    (select private.can_manage_provider(provider_id))
    and status in ('draft', 'pending_review')
    and is_demo = false
    and published_at is null
    and vertical = 'food'
    and exists (
      select 1 from public.providers p
      where p.id = provider_id
        and p.country_code = country_code
        and p.status not in ('suspended', 'rejected')
    )
  );

grant insert on public.listings to authenticated;
grant update (slug, title, description, region, city, address, currency, price_from_minor, status, updated_at)
  on public.listings to authenticated;

create or replace function private.provision_approved_provider_application(p_application_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_application public.provider_applications%rowtype;
  v_provider_id uuid;
  v_actor_id uuid := (select auth.uid());
begin
  if v_actor_id is null or not exists (
    select 1 from public.user_roles ur
    where ur.user_id = v_actor_id and ur.role = 'admin'
  ) then
    raise exception 'Administrator access is required.'
      using errcode = '42501';
  end if;

  select *
  into v_application
  from public.provider_applications pa
  where pa.id = p_application_id
  for update;

  if not found then
    raise exception 'Provider application was not found.'
      using errcode = 'P0002';
  end if;

  if v_application.status <> 'approved' then
    raise exception 'Only approved applications can be activated.'
      using errcode = '23514';
  end if;

  if v_application.provider_id is not null then
    return v_application.provider_id;
  end if;

  insert into public.providers (
    legal_name, public_name, country_code, region, city,
    contact_email, contact_phone, status
  ) values (
    v_application.legal_name, v_application.public_name, v_application.country_code,
    v_application.region, v_application.city, v_application.contact_email,
    v_application.contact_phone, 'draft'
  )
  returning id into v_provider_id;

  insert into public.provider_memberships(provider_id, user_id, membership_role)
  values (v_provider_id, v_application.applicant_user_id, 'owner');

  insert into public.user_roles(user_id, role, granted_by)
  values (v_application.applicant_user_id, 'provider', v_actor_id)
  on conflict (user_id, role) do nothing;

  update public.provider_applications
  set provider_id = v_provider_id,
      provisioned_at = now(),
      provisioned_by = v_actor_id,
      updated_at = now()
  where id = p_application_id;

  insert into public.audit_events(actor_user_id, action, entity_type, entity_id, metadata)
  values (
    v_actor_id,
    'provider.application.provisioned',
    'provider_application',
    p_application_id::text,
    jsonb_build_object('provider_id', v_provider_id, 'provider_user_id', v_application.applicant_user_id)
  );

  return v_provider_id;
end;
$function$;

revoke all on function private.provision_approved_provider_application(uuid) from public, anon;
grant execute on function private.provision_approved_provider_application(uuid) to authenticated;

create or replace function public.provision_approved_provider_application(p_application_id uuid)
returns uuid
language sql
security invoker
set search_path = ''
as $function$
  select private.provision_approved_provider_application(p_application_id);
$function$;

revoke all on function public.provision_approved_provider_application(uuid) from public, anon;
grant execute on function public.provision_approved_provider_application(uuid) to authenticated;
