create or replace function public.list_eligible_food_listings()
returns table(listing_id uuid,slug text,title text,city text)
language plpgsql
security definer
set search_path=''
as $$
begin
  if auth.uid() is null or not exists(select 1 from public.user_roles where user_id=auth.uid() and role='admin') then
    raise exception 'Administrator access is required.' using errcode='42501';
  end if;
  return query
    select l.id,l.slug,l.title,l.city
    from public.listings l
    where private.food_listing_publicly_eligible(l.id)
    order by l.title
    limit 250;
end;
$$;
revoke all on function public.list_eligible_food_listings() from public,anon;
grant execute on function public.list_eligible_food_listings() to authenticated;
