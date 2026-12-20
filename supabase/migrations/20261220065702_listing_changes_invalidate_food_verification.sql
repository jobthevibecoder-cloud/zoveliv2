-- Any change to listing identity, location or pricing invalidates the food-detail review.
create or replace function private.invalidate_food_verification_on_listing_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (new.title,new.description,new.country_code,new.region,new.city,new.address,new.currency,new.price_from_minor)
     is distinct from
     (old.title,old.description,old.country_code,old.region,old.city,old.address,old.currency,old.price_from_minor) then
    delete from public.food_listing_verifications where listing_id=old.id;
    update public.food_listing_details
      set last_confirmed_at=null,updated_at=now()
      where listing_id=old.id;
    if new.status='published' then
      new.status:='pending_review';
      new.published_at:=null;
      new.review_message:='Listing identity, location or pricing changed and requires fresh independent review.';
      new.reviewed_at:=null;
      new.reviewed_by:=null;
    end if;
    new.updated_at:=now();
  end if;
  return new;
end;
$$;
revoke all on function private.invalidate_food_verification_on_listing_change() from public,anon,authenticated;
drop trigger if exists invalidate_food_verification_on_listing_change on public.listings;
create trigger invalidate_food_verification_on_listing_change
before update of title,description,country_code,region,city,address,currency,price_from_minor
on public.listings
for each row execute function private.invalidate_food_verification_on_listing_change();
