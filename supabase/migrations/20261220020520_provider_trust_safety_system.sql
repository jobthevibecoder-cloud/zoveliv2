-- Provider trust and safety data model. Private evidence is stored in a non-public Storage bucket.
create schema if not exists private;
create or replace function private.is_admin() returns boolean language sql stable security definer set search_path=''
as $$ select exists(select 1 from public.user_roles ur where ur.user_id=(select auth.uid()) and ur.role='admin'); $$;
revoke all on function private.is_admin() from public,anon;
grant execute on function private.is_admin() to authenticated;

alter table public.providers add column if not exists verification_status text not null default 'not_submitted',
 add column if not exists verification_submitted_at timestamptz,
 add column if not exists verification_reviewed_at timestamptz,
 add column if not exists verification_reviewed_by uuid references auth.users(id) on delete set null,
 add column if not exists verification_message text,
 add column if not exists verification_expires_at timestamptz,
 add column if not exists verification_version integer not null default 0,
 add column if not exists compliance_status text not null default 'clear',
 add column if not exists compliance_review_due_at timestamptz;
alter table public.providers add constraint providers_verification_status_check check(verification_status in ('not_submitted','submitted','under_review','needs_information','verified','rejected','suspended','expired'));
alter table public.providers add constraint providers_compliance_status_check check(compliance_status in ('clear','watch','review_required','restricted','suspended'));

create table public.provider_verification_submissions(
 id uuid primary key default gen_random_uuid(),provider_id uuid not null references public.providers(id) on delete cascade,
 submitted_by uuid not null references auth.users(id),version integer not null,business_type text not null default 'sole_proprietor',
 representative_name text not null,representative_role text not null,business_registration_number text,business_website text,
 operating_address text not null,operating_summary text not null,declaration_accepted_at timestamptz not null default now(),
 status text not null default 'submitted' check(status in ('submitted','under_review','needs_information','verified','rejected','superseded','suspended')),
 review_message text,reviewed_by uuid references auth.users(id) on delete set null,reviewed_at timestamptz,verified_until timestamptz,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(provider_id,version)
);
create table public.provider_verification_documents(
 id uuid primary key default gen_random_uuid(),submission_id uuid references public.provider_verification_submissions(id) on delete cascade,
 provider_id uuid not null references public.providers(id) on delete cascade,uploaded_by uuid not null references auth.users(id),
 document_type text not null check(document_type in ('identity','business_registration','operating_permit','food_safety_permit','tax_registration','proof_of_address','authorization_letter','inspection_photo','other')),
 storage_path text not null unique,original_filename text not null,
 mime_type text not null check(mime_type in ('application/pdf','image/jpeg','image/png','image/webp')),
 file_size_bytes bigint not null check(file_size_bytes>0 and file_size_bytes<=10485760),
 issuing_authority text,document_reference_last4 text,issued_on date,expires_on date,
 review_status text not null default 'pending' check(review_status in ('pending','accepted','rejected','expired')),
 review_message text,reviewed_by uuid references auth.users(id) on delete set null,reviewed_at timestamptz,created_at timestamptz not null default now()
);
create table public.provider_duplicate_flags(
 id uuid primary key default gen_random_uuid(),provider_id uuid not null references public.providers(id) on delete cascade,
 matched_provider_id uuid not null references public.providers(id) on delete cascade,
 match_type text not null check(match_type in ('registration_number','phone','email','business_name')),
 match_value_hash text not null,status text not null default 'open' check(status in ('open','dismissed','confirmed')),
 resolution_note text,resolved_by uuid references auth.users(id) on delete set null,resolved_at timestamptz,created_at timestamptz not null default now(),
 check(provider_id<>matched_provider_id),unique(provider_id,matched_provider_id,match_type)
);
create table public.provider_inspections(
 id uuid primary key default gen_random_uuid(),provider_id uuid not null references public.providers(id) on delete cascade,
 inspection_type text not null check(inspection_type in ('remote','onsite','follow_up')),
 status text not null default 'scheduled' check(status in ('scheduled','passed','conditional','failed','cancelled')),
 scheduled_at timestamptz,completed_at timestamptz,inspector_user_id uuid references auth.users(id) on delete set null,
 findings text,corrective_actions text,next_review_at timestamptz,created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create table public.provider_compliance_events(
 id uuid primary key default gen_random_uuid(),provider_id uuid not null references public.providers(id) on delete cascade,
 document_id uuid references public.provider_verification_documents(id) on delete set null,
 event_type text not null check(event_type in ('document_expiring','document_expired','licence_missing','inspection_failed','complaint_received','listing_misrepresentation','manual_review','restriction_applied','restriction_lifted','provider_suspended','provider_reinstated')),
 severity text not null default 'medium' check(severity in ('low','medium','high','critical')),
 status text not null default 'open' check(status in ('open','in_progress','resolved','dismissed')),
 summary text not null,resolution_note text,due_at timestamptz,resolved_by uuid references auth.users(id) on delete set null,resolved_at timestamptz,
 created_by uuid references auth.users(id) on delete set null,created_at timestamptz not null default now()
);
create table public.provider_customer_reports(
 id uuid primary key default gen_random_uuid(),provider_id uuid not null references public.providers(id) on delete cascade,
 listing_id uuid references public.listings(id) on delete set null,reporter_user_id uuid references auth.users(id) on delete set null,
 category text not null check(category in ('misleading_listing','business_closed','wrong_location','safety_concern','poor_hygiene','fraud_or_impersonation','harassment','other')),
 description text not null check(length(btrim(description)) between 15 and 3000),
 status text not null default 'open' check(status in ('open','investigating','action_taken','dismissed')),
 severity text not null default 'medium' check(severity in ('low','medium','high','critical')),
 admin_notes text,assigned_to uuid references auth.users(id) on delete set null,resolved_by uuid references auth.users(id) on delete set null,
 resolved_at timestamptz,created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create table public.provider_verification_appeals(
 id uuid primary key default gen_random_uuid(),provider_id uuid not null references public.providers(id) on delete cascade,
 submission_id uuid references public.provider_verification_submissions(id) on delete set null,
 appellant_user_id uuid not null references auth.users(id),reason text not null check(length(btrim(reason)) between 20 and 3000),
 status text not null default 'submitted' check(status in ('submitted','under_review','upheld','overturned','withdrawn')),
 admin_response text,reviewed_by uuid references auth.users(id) on delete set null,reviewed_at timestamptz,created_at timestamptz not null default now()
);
create table public.provider_trust_public(
 provider_id uuid primary key references public.providers(id) on delete cascade,
 badge_status text not null check(badge_status in ('verified','inspection_current')),
 verified_at timestamptz not null,verified_until timestamptz,last_inspected_at timestamptz,updated_at timestamptz not null default now()
);
create index provider_verification_submissions_provider_idx on public.provider_verification_submissions(provider_id,created_at desc);
create index provider_verification_documents_provider_idx on public.provider_verification_documents(provider_id,expires_on);
create index provider_duplicate_flags_status_idx on public.provider_duplicate_flags(status,created_at desc);
create index provider_inspections_provider_idx on public.provider_inspections(provider_id,scheduled_at desc);
create index provider_compliance_events_provider_idx on public.provider_compliance_events(provider_id,status,due_at);
create index provider_customer_reports_status_idx on public.provider_customer_reports(status,severity,created_at desc);
create index provider_verification_appeals_provider_idx on public.provider_verification_appeals(provider_id,created_at desc);

alter table public.provider_verification_submissions enable row level security;
alter table public.provider_verification_documents enable row level security;
alter table public.provider_duplicate_flags enable row level security;
alter table public.provider_inspections enable row level security;
alter table public.provider_compliance_events enable row level security;
alter table public.provider_customer_reports enable row level security;
alter table public.provider_verification_appeals enable row level security;
alter table public.provider_trust_public enable row level security;
revoke all on public.provider_verification_submissions,public.provider_verification_documents,public.provider_duplicate_flags,public.provider_inspections,public.provider_compliance_events,public.provider_customer_reports,public.provider_verification_appeals,public.provider_trust_public from anon,authenticated;
grant select on public.provider_verification_submissions,public.provider_verification_documents,public.provider_duplicate_flags,public.provider_inspections,public.provider_compliance_events,public.provider_customer_reports,public.provider_verification_appeals to authenticated;
grant select on public.provider_trust_public to anon,authenticated;

create policy "provider verification owner or admin read" on public.provider_verification_submissions for select to authenticated using(private.can_manage_provider(provider_id) or (select private.is_admin()));
create policy "verification docs owner or admin read" on public.provider_verification_documents for select to authenticated using(private.can_manage_provider(provider_id) or (select private.is_admin()));
create policy "duplicate flags admin read" on public.provider_duplicate_flags for select to authenticated using((select private.is_admin()));
create policy "inspections provider or admin read" on public.provider_inspections for select to authenticated using(private.can_manage_provider(provider_id) or (select private.is_admin()));
create policy "compliance provider or admin read" on public.provider_compliance_events for select to authenticated using(private.can_manage_provider(provider_id) or (select private.is_admin()));
create policy "reports reporter or admin read" on public.provider_customer_reports for select to authenticated using(reporter_user_id=(select auth.uid()) or (select private.is_admin()));
create policy "appeals provider or admin read" on public.provider_verification_appeals for select to authenticated using(private.can_manage_provider(provider_id) or (select private.is_admin()));
create policy "public can read verified trust badges" on public.provider_trust_public for select to anon,authenticated using(badge_status in ('verified','inspection_current') and (verified_until is null or verified_until>now()));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('provider-verification','provider-verification',false,10485760,array['application/pdf','image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=false,file_size_limit=10485760,allowed_mime_types=excluded.allowed_mime_types;

create policy "provider verification evidence upload" on storage.objects for insert to authenticated with check(
 bucket_id='provider-verification'
 and (storage.foldername(name))[1] in (select pm.provider_id::text from public.provider_memberships pm where pm.user_id=(select auth.uid()) and pm.membership_role in ('owner','manager'))
 and (storage.foldername(name))[2]=(select auth.uid())::text
);
create policy "provider verification evidence read" on storage.objects for select to authenticated using(
 bucket_id='provider-verification' and ((storage.foldername(name))[1] in (select pm.provider_id::text from public.provider_memberships pm where pm.user_id=(select auth.uid())) or (select private.is_admin()))
);
create policy "provider verification evidence delete own" on storage.objects for delete to authenticated using(
 bucket_id='provider-verification'
 and (storage.foldername(name))[1] in (select pm.provider_id::text from public.provider_memberships pm where pm.user_id=(select auth.uid()) and pm.membership_role in ('owner','manager'))
 and (storage.foldername(name))[2]=(select auth.uid())::text
);
