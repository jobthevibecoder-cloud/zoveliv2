begin;

create extension if not exists pgtap with schema extensions;
grant usage on schema extensions to anon, authenticated;
select extensions.plan(3);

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
reset role;

select * from extensions.finish();
rollback;
