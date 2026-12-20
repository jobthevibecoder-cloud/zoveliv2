-- Existing provider profile updates are column-scoped; do not use a blanket trigger because auth.uid() remains the caller inside SECURITY DEFINER RPCs.
drop trigger if exists protect_provider_trust_fields on public.providers;
drop function if exists private.protect_provider_trust_fields();
revoke select on public.providers from anon;
grant select (id,public_name,country_code,region,city,status,verified_at) on public.providers to anon;
