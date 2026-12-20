-- SECURITY INVOKER public RPC wrappers call these private implementations as the authenticated caller.
-- Every implementation performs its own membership or admin authorization check.
grant execute on function private.register_provider_verification_document(uuid,text,text,text,bigint,text,text,text,date,date) to authenticated;
grant execute on function private.review_provider_document(uuid,text,text) to authenticated;
grant execute on function private.review_provider_verification(uuid,text,text,integer) to authenticated;
grant execute on function private.create_provider_inspection(uuid,text,timestamptz,text,text,text,timestamptz) to authenticated;
grant execute on function private.resolve_provider_compliance(uuid,text,text,text) to authenticated;
grant execute on function private.review_provider_report(uuid,text,text,text,boolean) to authenticated;
grant execute on function private.review_provider_appeal(uuid,text,text) to authenticated;
grant execute on function private.submit_provider_appeal(uuid,uuid,text) to authenticated;
grant execute on function private.create_provider_report(uuid,uuid,text,text) to authenticated;
grant execute on function private.resolve_provider_duplicate_flag(uuid,text,text) to authenticated;
grant execute on function private.reinstate_provider(uuid,text) to authenticated;

create or replace function private.expire_provider_documents()
returns integer language plpgsql security definer set search_path=''
as $$
declare v_count integer;
begin
 if (select auth.uid()) is not null and not private.is_admin() then raise exception 'Administrator access required.' using errcode='42501'; end if;
 insert into public.provider_compliance_events(provider_id,document_id,event_type,severity,summary,due_at)
 select d.provider_id,d.id,case when d.expires_on<current_date then 'document_expired' else 'document_expiring' end,
 case when d.expires_on<current_date then 'high' else 'medium' end,
 case when d.expires_on<current_date then 'A required provider document has expired.' else 'A provider document expires within 30 days.' end,d.expires_on::timestamptz
 from public.provider_verification_documents d where d.expires_on is not null and d.review_status='accepted' and d.expires_on<=current_date+30
 and not exists(select 1 from public.provider_compliance_events e where e.document_id=d.id and e.event_type in ('document_expiring','document_expired') and e.created_at::date=current_date);
 get diagnostics v_count=row_count;
 update public.provider_verification_documents set review_status='expired' where expires_on<current_date and review_status='accepted';
 with expired as (update public.providers p set verification_status='expired',compliance_status='review_required',compliance_review_due_at=now()+interval '7 days',status='draft',updated_at=now() where p.verification_expires_at<now() and p.verification_status='verified' returning p.id)
 insert into public.provider_compliance_events(provider_id,event_type,severity,summary,due_at)
 select id,'manual_review','high','Provider verification has expired; renew required evidence before publication.',now()+interval '7 days' from expired;
 delete from public.provider_trust_public t where t.verified_until is not null and t.verified_until<now();
 update public.listings l set status='hidden',published_at=null,updated_at=now() from public.providers p where p.id=l.provider_id and p.verification_status='expired' and l.status='published';
 return v_count;
end; $$;
revoke all on function private.expire_provider_documents() from public,anon;
grant execute on function private.expire_provider_documents() to authenticated;
