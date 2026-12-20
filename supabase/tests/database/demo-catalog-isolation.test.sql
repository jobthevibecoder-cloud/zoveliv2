begin;

create extension if not exists pgtap with schema extensions;
grant usage on schema extensions to anon, authenticated;
select extensions.plan(5);

select extensions.ok(
  not exists (
    select 1
    from pg_class c
    join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relkind in ('r','p') and not c.relrowsecurity
  ),
  'every public table enforces row-level security'
);

insert into public.providers(id,legal_name,public_name,country_code,status,verified_at,verification_status,verification_expires_at,verification_version,compliance_status)
values
 ('d0000000-0000-4000-8000-000000000001','DEMO Synthetic Provider','DEMO Synthetic Provider','KE','verified',now(),'verified',now()+interval '365 days',1,'clear'),
 ('d0000000-0000-4000-8000-000000000002','Regression Genuine Provider','Regression Genuine Provider','KE','verified',now(),'verified',now()+interval '365 days',1,'clear');

insert into public.listings(id,provider_id,slug,title,country_code,currency,status,is_demo,published_at)
values
 ('d1000000-0000-4000-8000-000000000001','d0000000-0000-4000-8000-000000000001','demo-public-guard-test','DEMO must not be public','KE','KES','published',true,now()),
 ('d1000000-0000-4000-8000-000000000002','d0000000-0000-4000-8000-000000000002','genuine-public-guard-test','Genuine test listing','KE','KES','published',false,now());

insert into public.food_listing_details(listing_id,category,menu_summary,opening_hours,average_visit_minutes,latitude,longitude,price_level)
values
 ('d1000000-0000-4000-8000-000000000001','restaurant','DEMO synthetic menu for RLS test.','{"mon":[{"open":"08:00","close":"18:00"}]}',60,-1.286389,36.817223,1),
 ('d1000000-0000-4000-8000-000000000002','restaurant','Genuine test menu, awaiting independent review.','{"mon":[{"open":"08:00","close":"18:00"}]}',60,-1.286389,36.817223,1);

set local role anon;
select extensions.is(
  (select count(*)::integer from public.listings where slug='demo-public-guard-test'),
  0,
  'anonymous catalogue cannot see demo listings'
);
select extensions.is(
  (select count(*)::integer from public.listings where slug='genuine-public-guard-test'),
  1,
  'anonymous catalogue can see an eligible genuine published listing'
);
select extensions.is(
  (select count(*)::integer from public.food_listing_details where listing_id='d1000000-0000-4000-8000-000000000001'),
  0,
  'anonymous catalogue cannot see synthetic food details'
);
select extensions.is(
  (select count(*)::integer from public.food_listing_details where listing_id='d1000000-0000-4000-8000-000000000002'),
  0,
  'anonymous catalogue cannot see food details awaiting independent verification'
);
reset role;

select * from extensions.finish();
rollback;
