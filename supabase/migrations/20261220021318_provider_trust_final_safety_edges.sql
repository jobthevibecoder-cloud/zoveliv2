create unique index if not exists provider_one_open_appeal_per_submission
on public.provider_verification_appeals(provider_id,submission_id)
where status in ('submitted','under_review');

create or replace function private.review_provider_document(p_document_id uuid,p_decision text,p_message text)
returns void language plpgsql security definer set search_path=''
as $$
declare v_actor uuid:=(select auth.uid());
begin
 if v_actor is null or not private.is_admin() then raise exception 'Administrator access required.' using errcode='42501'; end if;
 if p_decision not in ('accepted','rejected') then raise exception 'Invalid document decision.' using errcode='22023'; end if;
 if p_decision='rejected' and nullif(btrim(coalesce(p_message,'')),'') is null then raise exception 'Add a reason when rejecting evidence.' using errcode='22023'; end if;
 update public.provider_verification_documents set review_status=p_decision,review_message=nullif(left(btrim(coalesce(p_message,'')),1000),''),reviewed_by=v_actor,reviewed_at=now() where id=p_document_id;
 if not found then raise exception 'Document not found.' using errcode='P0002'; end if;
 insert into public.audit_events(actor_user_id,action,entity_type,entity_id,metadata) values(v_actor,'provider.verification.document_reviewed','verification_document',p_document_id::text,jsonb_build_object('decision',p_decision,'message',p_message));
end; $$;
revoke all on function private.review_provider_document(uuid,text,text) from public,anon,authenticated;

create or replace function private.create_provider_report(p_provider_id uuid,p_listing_id uuid,p_category text,p_description text)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_actor uuid:=(select auth.uid());v_id uuid;v_recent integer;
begin
 if v_actor is null then raise exception 'Sign in to report a provider.' using errcode='42501'; end if;
 if length(btrim(coalesce(p_description,'')))<15 then raise exception 'Please provide at least 15 characters of detail.' using errcode='22023'; end if;
 if p_category not in ('misleading_listing','business_closed','wrong_location','safety_concern','poor_hygiene','fraud_or_impersonation','harassment','other') then raise exception 'Invalid report category.' using errcode='22023'; end if;
 if not exists(select 1 from public.providers p where p.id=p_provider_id) then raise exception 'Provider not found.' using errcode='P0002'; end if;
 if p_listing_id is not null and not exists(select 1 from public.listings l where l.id=p_listing_id and l.provider_id=p_provider_id) then raise exception 'Listing does not belong to this provider.' using errcode='22023'; end if;
 select count(*) into v_recent from public.provider_customer_reports r where r.reporter_user_id=v_actor and r.provider_id=p_provider_id and r.created_at>now()-interval '24 hours';
 if v_recent>=5 then raise exception 'You have reached the daily report limit for this business.' using errcode='P0001'; end if;
 insert into public.provider_customer_reports(provider_id,listing_id,reporter_user_id,category,description) values(p_provider_id,p_listing_id,v_actor,p_category,btrim(p_description)) returning id into v_id;
 insert into public.audit_events(actor_user_id,action,entity_type,entity_id,metadata) values(v_actor,'provider.report.submitted','provider_customer_report',v_id::text,jsonb_build_object('provider_id',p_provider_id,'listing_id',p_listing_id,'category',p_category));
 return v_id;
end; $$;
revoke all on function private.create_provider_report(uuid,uuid,text,text) from public,anon,authenticated;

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
 with expired as (
  update public.providers p set verification_status='expired',compliance_status='review_required',compliance_review_due_at=now()+interval '7 days',status='draft',updated_at=now()
  where p.verification_expires_at<now() and p.verification_status='verified' returning p.id
 )
 insert into public.provider_compliance_events(provider_id,event_type,severity,summary,due_at)
 select id,'manual_review','high','Provider verification has expired; renew required evidence before publication.',now()+interval '7 days' from expired;
 delete from public.provider_trust_public t where t.verified_until is not null and t.verified_until<now();
 update public.listings l set status='hidden',published_at=null,updated_at=now() from public.providers p where p.id=l.provider_id and p.verification_status='expired' and l.status='published';
 return v_count;
end; $$;
revoke all on function private.expire_provider_documents() from public,anon,authenticated;

create or replace function private.resolve_provider_compliance(p_event_id uuid,p_status text,p_note text,p_restriction text)
returns void language plpgsql security definer set search_path=''
as $$
declare v_actor uuid:=(select auth.uid());v_provider uuid;
begin
 if v_actor is null or not private.is_admin() then raise exception 'Administrator access required.' using errcode='42501'; end if;
 if p_status not in ('in_progress','resolved','dismissed') then raise exception 'Invalid event status.' using errcode='22023'; end if;
 update public.provider_compliance_events set status=p_status,resolution_note=nullif(left(btrim(coalesce(p_note,'')),2000),''),resolved_by=v_actor,resolved_at=case when p_status in ('resolved','dismissed') then now() else null end where id=p_event_id returning provider_id into v_provider;
 if v_provider is null then raise exception 'Compliance event not found.' using errcode='P0002'; end if;
 if p_restriction in ('clear','watch','review_required','restricted','suspended') then update public.providers set compliance_status=p_restriction,compliance_review_due_at=null,updated_at=now() where id=v_provider; end if;
 if p_restriction in ('restricted','suspended') then delete from public.provider_trust_public where provider_id=v_provider; update public.listings set status='hidden',published_at=null,updated_at=now() where provider_id=v_provider and status='published'; end if;
 if p_restriction='suspended' then update public.providers set status='suspended',verification_status='suspended' where id=v_provider; end if;
 if p_restriction='clear' then
  insert into public.provider_trust_public(provider_id,badge_status,verified_at,verified_until)
  select id,'verified',verified_at,verification_expires_at from public.providers where id=v_provider and verification_status='verified' and verified_at is not null
  on conflict(provider_id) do update set badge_status='verified',verified_at=excluded.verified_at,verified_until=excluded.verified_until,updated_at=now();
 end if;
 insert into public.audit_events(actor_user_id,action,entity_type,entity_id,metadata) values(v_actor,'provider.compliance.updated','provider_compliance_event',p_event_id::text,jsonb_build_object('provider_id',v_provider,'status',p_status,'restriction',p_restriction,'note',p_note));
end; $$;
revoke all on function private.resolve_provider_compliance(uuid,text,text,text) from public,anon,authenticated;
