-- Public food facts are exposed only while their independent review remains current.
grant usage on schema private to anon,authenticated;
create or replace function private.food_listing_verification_is_current(p_listing_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.food_listing_verifications fv
    where fv.listing_id=p_listing_id and fv.status='verified'
      and fv.verified_at>now()-interval '180 days'
  );
$$;
revoke all on function private.food_listing_verification_is_current(uuid) from public;
grant execute on function private.food_listing_verification_is_current(uuid) to anon,authenticated;

drop policy if exists food_details_select_public on public.food_listing_details;
create policy food_details_select_public on public.food_listing_details
for select to anon,authenticated
using (
  exists (
    select 1 from public.listings l join public.providers p on p.id=l.provider_id
    where l.id=listing_id and l.status='published' and l.is_demo=false
      and p.status='verified' and p.verification_status='verified'
      and p.verification_expires_at>now() and p.compliance_status='clear'
      and private.food_listing_verification_is_current(l.id)
  )
);
