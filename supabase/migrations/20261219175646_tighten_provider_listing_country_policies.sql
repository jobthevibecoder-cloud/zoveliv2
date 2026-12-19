grant update (legal_name, public_name, region, city, contact_email, contact_phone, updated_at)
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
      where p.id = listings.provider_id
        and p.country_code = listings.country_code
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
      where p.id = listings.provider_id
        and p.country_code = listings.country_code
        and p.status not in ('suspended', 'rejected')
    )
  );
