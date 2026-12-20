-- Provider identity/contact/location changes invalidate food listing verification for that provider.
create or replace function private.invalidate_food_reviews_on_provider_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (new.legal_name,new.public_name,new.country_code,new.region,new.city,new.contact_email,new.contact_phone)
     is distinct from
     (old.legal_name,old.public_name,old.country_code,old.region,old.city,old.contact_email,old.contact_phone) then
    delete from public.food_listing_verifications fv
    using public.listings l
    where fv.listing_id=l.id and l.provider_id=old.id;
    update public.food_listing_details f
      set last_confirmed_at=null,updated_at=now()
    from public.listings l
    where l.id=f.listing_id and l.provider_id=old.id;
    update public.listings
      set status='pending_review',published_at=null,
          review_message='Provider identity or contact/location details changed and require fresh independent review.',
          reviewed_at=null,reviewed_by=null,updated_at=now()
      where provider_id=old.id and status='published';
  end if;
  return new;
end;
$$;
revoke all on function private.invalidate_food_reviews_on_provider_change() from public,anon,authenticated;
drop trigger if exists invalidate_food_reviews_on_provider_change on public.providers;
create trigger invalidate_food_reviews_on_provider_change
before update of legal_name,public_name,country_code,region,city,contact_email,contact_phone
on public.providers
for each row execute function private.invalidate_food_reviews_on_provider_change();
