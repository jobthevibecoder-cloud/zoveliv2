-- Stage evidence privately before submitting a verification case, then force writes through RPCs.
alter table public.provider_verification_documents alter column submission_id drop not null;
drop policy if exists "verification docs owner upload" on public.provider_verification_documents;
create policy "verification docs owner upload" on public.provider_verification_documents for insert to authenticated
with check(uploaded_by=(select auth.uid()) and private.can_manage_provider(provider_id)
 and (submission_id is null or exists(select 1 from public.provider_verification_submissions s where s.id=submission_id and s.provider_id=provider_id))
 and exists(select 1 from storage.objects o where o.bucket_id='provider-verification' and o.name=storage_path));
drop policy if exists "provider verification owner submits" on public.provider_verification_submissions;
revoke insert on public.provider_verification_submissions,public.provider_verification_documents from authenticated;
grant select on public.provider_verification_submissions,public.provider_verification_documents to authenticated;

create or replace function private.expire_provider_documents()
returns integer language plpgsql security definer set search_path=''
as $$
declare v_count integer;
begin
 insert into public.provider_compliance_events(provider_id,document_id,event_type,severity,summary,due_at)
 select d.provider_id,d.id,case when d.expires_on<current_date then 'document_expired' else 'document_expiring' end,
 case when d.expires_on<current_date then 'high' else 'medium' end,
 case when d.expires_on<current_date then 'A required provider document has expired.' else 'A provider document expires within 30 days.' end,d.expires_on::timestamptz
 from public.provider_verification_documents d where d.expires_on is not null and d.review_status='accepted' and d.expires_on<=current_date+30
 and not exists(select 1 from public.provider_compliance_events e where e.document_id=d.id and e.event_type in ('document_expiring','document_expired') and e.created_at::date=current_date);
 get diagnostics v_count=row_count;
 update public.provider_verification_documents set review_status='expired' where expires_on<current_date and review_status='accepted';
 update public.providers p set verification_status='expired',compliance_status='review_required',compliance_review_due_at=now()+interval '7 days',status='draft',updated_at=now()
 where p.verification_expires_at<now() and p.verification_status='verified';
 delete from public.provider_trust_public t where t.verified_until is not null and t.verified_until<now();
 return v_count;
end; $$;
revoke all on function private.expire_provider_documents() from public,anon,authenticated;

create or replace function public.run_provider_compliance_sweep()
returns integer language plpgsql security invoker set search_path=''
as $$ begin if not private.is_admin() then raise exception 'Administrator access required.' using errcode='42501'; end if; return private.expire_provider_documents(); end; $$;
revoke all on function public.run_provider_compliance_sweep() from public,anon;
grant execute on function public.run_provider_compliance_sweep() to authenticated;

create or replace function private.create_provider_report(p_provider_id uuid,p_listing_id uuid,p_category text,p_description text)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_actor uuid:=(select auth.uid());v_id uuid;
begin
 if v_actor is null then raise exception 'Sign in to report a provider.' using errcode='42501'; end if;
 if length(btrim(coalesce(p_description,'')))<15 then raise exception 'Please provide at least 15 characters of detail.' using errcode='22023'; end if;
 if p_category not in ('misleading_listing','business_closed','wrong_location','safety_concern','poor_hygiene','fraud_or_impersonation','harassment','other') then raise exception 'Invalid report category.' using errcode='22023'; end if;
 if not exists(select 1 from public.providers p where p.id=p_provider_id) then raise exception 'Provider not found.' using errcode='P0002'; end if;
 if p_listing_id is not null and not exists(select 1 from public.listings l where l.id=p_listing_id and l.provider_id=p_provider_id) then raise exception 'Listing does not belong to this provider.' using errcode='22023'; end if;
 insert into public.provider_customer_reports(provider_id,listing_id,reporter_user_id,category,description) values(p_provider_id,p_listing_id,v_actor,p_category,btrim(p_description)) returning id into v_id;
 insert into public.audit_events(actor_user_id,action,entity_type,entity_id,metadata) values(v_actor,'provider.report.submitted','provider_customer_report',v_id::text,jsonb_build_object('provider_id',p_provider_id,'listing_id',p_listing_id,'category',p_category));
 return v_id;
end; $$;
revoke all on function private.create_provider_report(uuid,uuid,text,text) from public,anon,authenticated;
create or replace function public.create_provider_report(p_provider_id uuid,p_listing_id uuid,p_category text,p_description text)
returns uuid language sql security invoker set search_path=''
as $$ select private.create_provider_report(p_provider_id,p_listing_id,p_category,p_description); $$;
revoke all on function public.create_provider_report(uuid,uuid,text,text) from public,anon;
grant execute on function public.create_provider_report(uuid,uuid,text,text) to authenticated;

create or replace function private.submit_provider_appeal(p_provider_id uuid,p_submission_id uuid,p_reason text)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_actor uuid:=(select auth.uid());v_id uuid;
begin
 if v_actor is null or not private.can_manage_provider(p_provider_id) then raise exception 'Provider owner access required.' using errcode='42501'; end if;
 if length(btrim(coalesce(p_reason,'')))<20 then raise exception 'Appeal explanation must be at least 20 characters.' using errcode='22023'; end if;
 if not exists(select 1 from public.provider_verification_submissions s where s.id=p_submission_id and s.provider_id=p_provider_id and s.status='rejected') then raise exception 'Only a rejected verification can be appealed.' using errcode='23514'; end if;
 insert into public.provider_verification_appeals(provider_id,submission_id,appellant_user_id,reason) values(p_provider_id,p_submission_id,v_actor,btrim(p_reason)) returning id into v_id;
 insert into public.audit_events(actor_user_id,action,entity_type,entity_id,metadata) values(v_actor,'provider.verification.appeal_submitted','provider_appeal',v_id::text,jsonb_build_object('provider_id',p_provider_id));
 return v_id;
end; $$;
revoke all on function private.submit_provider_appeal(uuid,uuid,text) from public,anon,authenticated;
create or replace function public.submit_provider_appeal(p_provider_id uuid,p_submission_id uuid,p_reason text)
returns uuid language sql security invoker set search_path=''
as $$ select private.submit_provider_appeal(p_provider_id,p_submission_id,p_reason); $$;
revoke all on function public.submit_provider_appeal(uuid,uuid,text) from public,anon;
grant execute on function public.submit_provider_appeal(uuid,uuid,text) to authenticated;
