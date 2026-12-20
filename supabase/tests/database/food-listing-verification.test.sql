begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(8);
select extensions.ok(
  (select relrowsecurity from pg_class where oid='public.food_listing_verifications'::regclass),
  'food verification records enforce row-level security'
);
select extensions.ok(
  not has_table_privilege('anon','public.food_listing_verifications','select'),
  'anonymous users cannot read private food verification records'
);
select extensions.ok(
  not has_column_privilege('authenticated','public.food_listing_details','last_confirmed_at','update'),
  'providers cannot set the independent verification timestamp'
);
select extensions.ok(
  not has_table_privilege('authenticated','public.food_listing_details','delete'),
  'providers cannot delete food details and bypass review invalidation'
);
select extensions.ok(
  has_function_privilege('anon','private.food_listing_verification_is_current(uuid)','execute'),
  'public policy can safely query only the boolean freshness helper'
);
select extensions.ok(
  has_function_privilege('anon','private.food_listing_publicly_eligible(uuid)','execute'),
  'anonymous discovery can use the restricted public eligibility predicate'
);
select extensions.ok(
  not has_table_privilege('anon','public.providers','select'),
  'anonymous users do not receive direct access to provider records'
);
select extensions.ok(
  has_function_privilege('authenticated','public.review_food_listing_details(uuid,text,jsonb,text)','execute'),
  'authenticated clients can invoke the admin-checked verification RPC'
);
select * from extensions.finish();
rollback;
