create table public.provider_applications (
  id uuid primary key default gen_random_uuid(),
  applicant_user_id uuid not null references auth.users(id) on delete cascade,
  legal_name text not null,
  public_name text not null,
  country_code char(2) not null,
  region text,
  city text,
  contact_email text not null,
  contact_phone text,
  website_url text,
  business_summary text,
  status text not null default 'pending_review'
    check (status in ('pending_review', 'needs_information', 'approved', 'rejected')),
  terms_version text not null,
  terms_accepted_at timestamptz not null,
  review_message text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint provider_applications_legal_name_length check (char_length(btrim(legal_name)) between 2 and 160),
  constraint provider_applications_public_name_length check (char_length(btrim(public_name)) between 2 and 120),
  constraint provider_applications_country_code_format check (country_code ~ '^[A-Z]{2}$'),
  constraint provider_applications_contact_email_length check (char_length(btrim(contact_email)) between 5 and 254),
  constraint provider_applications_contact_phone_length check (contact_phone is null or char_length(btrim(contact_phone)) <= 40),
  constraint provider_applications_website_length check (website_url is null or char_length(btrim(website_url)) <= 300),
  constraint provider_applications_summary_length check (business_summary is null or char_length(btrim(business_summary)) <= 2000)
);

create index provider_applications_applicant_created_idx
  on public.provider_applications (applicant_user_id, created_at desc);
create index provider_applications_status_created_idx
  on public.provider_applications (status, created_at asc);

create unique index provider_applications_one_pending_per_user
  on public.provider_applications (applicant_user_id)
  where status = 'pending_review';

alter table public.provider_applications enable row level security;

grant select, insert, update on public.provider_applications to authenticated;
revoke all on public.provider_applications from anon;

create policy "Applicants can view their own applications"
  on public.provider_applications
  for select to authenticated
  using ((select auth.uid()) = applicant_user_id or (select private.has_app_role('admin')));

create policy "Applicants can submit their own applications"
  on public.provider_applications
  for insert to authenticated
  with check (
    (select auth.uid()) = applicant_user_id
    and status = 'pending_review'
    and terms_accepted_at is not null
    and terms_version = 'provider-terms-v1'
  );

create policy "Admins can review provider applications"
  on public.provider_applications
  for update to authenticated
  using ((select private.has_app_role('admin')))
  with check ((select private.has_app_role('admin')));
