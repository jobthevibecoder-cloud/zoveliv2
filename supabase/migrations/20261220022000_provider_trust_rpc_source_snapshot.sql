-- Canonical snapshot of provider trust and listing publication RPCs.
-- Recreates private implementations and public wrappers after the table/RLS migrations.

CREATE OR REPLACE FUNCTION private.create_provider_inspection(p_provider_id uuid, p_type text, p_scheduled_at timestamp with time zone, p_findings text, p_status text, p_corrective_actions text, p_next_review_at timestamp with time zone)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_actor uuid:=(select auth.uid()); v_id uuid;
begin
 if v_actor is null or not private.is_admin() then raise exception 'Administrator access required.' using errcode='42501'; end if;
 insert into public.provider_inspections(provider_id,inspection_type,status,scheduled_at,completed_at,inspector_user_id,findings,corrective_actions,next_review_at)
 values(p_provider_id,p_type,coalesce(p_status,'scheduled'),p_scheduled_at,case when p_status in ('passed','conditional','failed') then now() else null end,v_actor,p_findings,p_corrective_actions,p_next_review_at)
 returning id into v_id;
 if not found then raise exception 'Provider not found.' using errcode='P0002'; end if;
 if p_status='passed' then update public.provider_trust_public set last_inspected_at=now(),updated_at=now() where provider_id=p_provider_id; end if;
 if p_status='failed' then
  insert into public.provider_compliance_events(provider_id,event_type,severity,summary,due_at,created_by) values(p_provider_id,'inspection_failed','high',coalesce(p_findings,'Inspection failed'),p_next_review_at,v_actor);
  update public.providers set compliance_status='review_required',compliance_review_due_at=p_next_review_at where id=p_provider_id;
 end if;
 insert into public.audit_events(actor_user_id,action,entity_type,entity_id,metadata) values(v_actor,'provider.inspection.recorded','provider_inspection',v_id::text,jsonb_build_object('provider_id',p_provider_id,'status',p_status));
 return v_id;
end;
$function$;

CREATE OR REPLACE FUNCTION private.create_provider_report(p_provider_id uuid, p_listing_id uuid, p_category text, p_description text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
end;
$function$;

CREATE OR REPLACE FUNCTION private.expire_provider_documents()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_count integer;
begin
 -- Authenticated callers must be admins. The scheduled pg_cron connection has no auth.uid() and runs with the database owner role.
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
end; $function$;

CREATE OR REPLACE FUNCTION private.is_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.user_roles ur
    where ur.user_id = (select auth.uid()) and ur.role = 'admin'
  );
$function$;

CREATE OR REPLACE FUNCTION private.moderate_provider_listing(p_listing_id uuid, p_decision text, p_review_message text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 v_actor_id uuid:=(select auth.uid());
 v_listing public.listings%rowtype;
 v_provider public.providers%rowtype;
 v_next_status text;
 v_published_at timestamptz;
 v_message text:=nullif(left(btrim(coalesce(p_review_message,'')),1000),'');
begin
 if v_actor_id is null or not private.is_admin() then raise exception 'Administrator access is required.' using errcode='42501'; end if;
 if p_decision not in ('publish','needs_changes','reject') then raise exception 'Invalid listing review decision.' using errcode='22023'; end if;
 if p_decision in ('needs_changes','reject') and v_message is null then raise exception 'Add a message explaining the requested changes or rejection.' using errcode='22023'; end if;
 select * into v_listing from public.listings l where l.id=p_listing_id for update;
 if not found then raise exception 'Listing was not found.' using errcode='P0002'; end if;
 if v_listing.status<>'pending_review' then raise exception 'Only listings awaiting review can be moderated.' using errcode='23514'; end if;
 select * into v_provider from public.providers p where p.id=v_listing.provider_id;
 if not found then raise exception 'The listing provider could not be found.' using errcode='23503'; end if;
 if p_decision='publish' then
  if v_provider.status<>'verified'
    or v_provider.verification_status<>'verified'
    or v_provider.verified_at is null
    or v_provider.verification_expires_at is null
    or v_provider.verification_expires_at<=now()
    or v_provider.compliance_status<>'clear' then
   raise exception 'The provider must have current verification and clear compliance before this listing can be published.' using errcode='23514';
  end if;
  v_next_status:='published';v_published_at:=now();
 elsif p_decision='needs_changes' then
  v_next_status:='needs_changes';v_published_at:=null;
 else
  v_next_status:='rejected';v_published_at:=null;
 end if;
 update public.listings set status=v_next_status,published_at=v_published_at,review_message=v_message,
  reviewed_at=now(),reviewed_by=v_actor_id,updated_at=now() where id=p_listing_id;
 insert into public.audit_events(actor_user_id,action,entity_type,entity_id,metadata)
 values(v_actor_id,case p_decision when 'publish' then 'listing.published' when 'needs_changes' then 'listing.changes_requested' else 'listing.rejected' end,
 'listing',p_listing_id::text,jsonb_build_object('provider_id',v_listing.provider_id,'previous_status',v_listing.status,'new_status',v_next_status,'review_message',v_message));
 return v_next_status;
end;
$function$;

CREATE OR REPLACE FUNCTION private.register_provider_verification_document(p_provider_id uuid, p_storage_path text, p_filename text, p_mime_type text, p_size bigint, p_document_type text, p_issuer text, p_reference_last4 text, p_issued_on date, p_expires_on date)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_actor uuid:=(select auth.uid()); v_id uuid;
begin
 if v_actor is null or not private.can_manage_provider(p_provider_id) then
  raise exception 'Provider owner access required.' using errcode='42501';
 end if;
 if p_storage_path !~ ('^'||p_provider_id::text||'/'||v_actor::text||'/[^/]+$') then
  raise exception 'Invalid evidence storage path.' using errcode='22023';
 end if;
 if not exists(select 1 from storage.objects o where o.bucket_id='provider-verification' and o.name=p_storage_path) then
  raise exception 'Evidence upload not found.' using errcode='P0002';
 end if;
 if p_mime_type not in ('application/pdf','image/jpeg','image/png','image/webp')
   or p_size<1 or p_size>10485760 then raise exception 'Unsupported document format or size.' using errcode='22023'; end if;
 insert into public.provider_verification_documents(
  submission_id,provider_id,uploaded_by,document_type,storage_path,original_filename,mime_type,file_size_bytes,
  issuing_authority,document_reference_last4,issued_on,expires_on
 ) values(null,p_provider_id,v_actor,p_document_type,p_storage_path,left(p_filename,180),p_mime_type,p_size,
 nullif(left(btrim(coalesce(p_issuer,'')),160),''),nullif(left(regexp_replace(coalesce(p_reference_last4,''),'[^0-9A-Za-z]','','g'),4),''),
 p_issued_on,p_expires_on)
 returning id into v_id;
 insert into public.audit_events(actor_user_id,action,entity_type,entity_id,metadata)
 values(v_actor,'provider.verification.document_uploaded','verification_document',v_id::text,
 jsonb_build_object('provider_id',p_provider_id,'document_type',p_document_type));
 return v_id;
end;
$function$;

CREATE OR REPLACE FUNCTION private.reinstate_provider(p_provider_id uuid, p_note text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_actor uuid:=(select auth.uid()); v_provider public.providers%rowtype;
begin
 if v_actor is null or not private.is_admin() then raise exception 'Administrator access required.' using errcode='42501'; end if;
 select * into v_provider from public.providers where id=p_provider_id for update;
 if not found then raise exception 'Provider not found.' using errcode='P0002'; end if;
 if v_provider.verification_status<>'suspended' then raise exception 'Provider is not suspended.' using errcode='23514'; end if;
 if v_provider.verification_expires_at is not null and v_provider.verification_expires_at<now() then raise exception 'Verification expired; request new evidence instead of reinstating.' using errcode='23514'; end if;
 update public.providers set status='verified',verification_status='verified',compliance_status='clear',verification_message=null,updated_at=now() where id=p_provider_id;
 insert into public.provider_trust_public(provider_id,badge_status,verified_at,verified_until)
 values(p_provider_id,'verified',v_provider.verified_at,v_provider.verification_expires_at)
 on conflict(provider_id) do update set badge_status='verified',verified_at=excluded.verified_at,verified_until=excluded.verified_until,updated_at=now();
 insert into public.audit_events(actor_user_id,action,entity_type,entity_id,metadata)
 values(v_actor,'provider.reinstated','provider',p_provider_id::text,jsonb_build_object('note',p_note));
end;
$function$;

CREATE OR REPLACE FUNCTION private.resolve_provider_compliance(p_event_id uuid, p_status text, p_note text, p_restriction text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_actor uuid:=(select auth.uid());v_provider uuid;
begin
 if v_actor is null or not private.is_admin() then raise exception 'Administrator access required.' using errcode='42501'; end if;
 if p_status not in ('in_progress','resolved','dismissed') then raise exception 'Invalid event status.' using errcode='22023'; end if;
 update public.provider_compliance_events set status=p_status,resolution_note=nullif(left(btrim(coalesce(p_note,'')),2000),''),
 resolved_by=v_actor,resolved_at=case when p_status in ('resolved','dismissed') then now() else null end
 where id=p_event_id returning provider_id into v_provider;
 if v_provider is null then raise exception 'Compliance event not found.' using errcode='P0002'; end if;
 if p_restriction in ('clear','watch','review_required','restricted','suspended') then
  update public.providers set compliance_status=p_restriction,compliance_review_due_at=null,updated_at=now() where id=v_provider;
 end if;
 if p_restriction in ('restricted','suspended') then delete from public.provider_trust_public where provider_id=v_provider; end if;
 if p_restriction in ('restricted','suspended') then
  update public.listings set status='hidden',published_at=null,updated_at=now() where provider_id=v_provider and status='published';
 end if;
 if p_restriction='suspended' then update public.providers set status='suspended',verification_status='suspended' where id=v_provider; end if;
 if p_restriction='clear' then
  insert into public.provider_trust_public(provider_id,badge_status,verified_at,verified_until)
  select id,'verified',verified_at,verification_expires_at from public.providers where id=v_provider and verification_status='verified' and verified_at is not null
  on conflict(provider_id) do update set badge_status='verified',verified_at=excluded.verified_at,verified_until=excluded.verified_until,updated_at=now();
 end if;
 insert into public.audit_events(actor_user_id,action,entity_type,entity_id,metadata)
 values(v_actor,'provider.compliance.updated','provider_compliance_event',p_event_id::text,jsonb_build_object('provider_id',v_provider,'status',p_status,'restriction',p_restriction,'note',p_note));
end;
$function$;

CREATE OR REPLACE FUNCTION private.resolve_provider_duplicate_flag(p_flag_id uuid, p_status text, p_note text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_actor uuid:=(select auth.uid());
begin
 if v_actor is null or not private.is_admin() then raise exception 'Administrator access required.' using errcode='42501'; end if;
 if p_status not in ('dismissed','confirmed') then raise exception 'Invalid duplicate review decision.' using errcode='22023'; end if;
 update public.provider_duplicate_flags set status=p_status,resolution_note=left(btrim(coalesce(p_note,'')),1000),
  resolved_by=v_actor,resolved_at=now() where id=p_flag_id;
 if not found then raise exception 'Duplicate flag not found.' using errcode='P0002'; end if;
 insert into public.audit_events(actor_user_id,action,entity_type,entity_id,metadata)
 values(v_actor,'provider.duplicate_flag.'||p_status,'provider_duplicate_flag',p_flag_id::text,jsonb_build_object('note',p_note));
end;
$function$;

CREATE OR REPLACE FUNCTION private.review_provider_appeal(p_appeal_id uuid, p_decision text, p_response text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_actor uuid:=(select auth.uid()); v_provider uuid;
begin
 if v_actor is null or not private.is_admin() then raise exception 'Administrator access required.' using errcode='42501'; end if;
 if p_decision not in ('upheld','overturned') then raise exception 'Invalid appeal decision.' using errcode='22023'; end if;
 update public.provider_verification_appeals set status=p_decision,admin_response=left(btrim(coalesce(p_response,'')),3000),
 reviewed_by=v_actor,reviewed_at=now() where id=p_appeal_id returning provider_id into v_provider;
 if v_provider is null then raise exception 'Appeal not found.' using errcode='P0002'; end if;
 if p_decision='overturned' then
   update public.providers set status='draft',verification_status='needs_information',verification_message='Appeal accepted. Please submit updated verification evidence.',updated_at=now() where id=v_provider;
 end if;
 insert into public.audit_events(actor_user_id,action,entity_type,entity_id,metadata)
 values(v_actor,'provider.verification.appeal_'||p_decision,'provider_appeal',p_appeal_id::text,jsonb_build_object('provider_id',v_provider,'response',p_response));
end;
$function$;

CREATE OR REPLACE FUNCTION private.review_provider_document(p_document_id uuid, p_decision text, p_message text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_actor uuid:=(select auth.uid());
begin
 if v_actor is null or not private.is_admin() then raise exception 'Administrator access required.' using errcode='42501'; end if;
 if p_decision not in ('accepted','rejected') then raise exception 'Invalid document decision.' using errcode='22023'; end if;
 if p_decision='rejected' and nullif(btrim(coalesce(p_message,'')),'') is null then raise exception 'Add a reason when rejecting evidence.' using errcode='22023'; end if;
 update public.provider_verification_documents set review_status=p_decision,
  review_message=nullif(left(btrim(coalesce(p_message,'')),1000),''),reviewed_by=v_actor,reviewed_at=now()
 where id=p_document_id;
 if not found then raise exception 'Document not found.' using errcode='P0002'; end if;
 insert into public.audit_events(actor_user_id,action,entity_type,entity_id,metadata)
 values(v_actor,'provider.verification.document_reviewed','verification_document',p_document_id::text,
 jsonb_build_object('decision',p_decision,'message',p_message));
end;
$function$;

CREATE OR REPLACE FUNCTION private.review_provider_report(p_report_id uuid, p_status text, p_severity text, p_admin_notes text, p_create_compliance_event boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_actor uuid:=(select auth.uid()); v_provider uuid; v_summary text; v_severity text;
begin
 if v_actor is null or not private.is_admin() then raise exception 'Administrator access required.' using errcode='42501'; end if;
 update public.provider_customer_reports set status=p_status,severity=coalesce(p_severity,severity),
 admin_notes=nullif(left(btrim(coalesce(p_admin_notes,'')),3000),''),assigned_to=coalesce(assigned_to,v_actor),
 resolved_by=case when p_status in ('action_taken','dismissed') then v_actor else resolved_by end,
 resolved_at=case when p_status in ('action_taken','dismissed') then now() else null end,updated_at=now()
 where id=p_report_id returning provider_id,description,severity into v_provider,v_summary,v_severity;
 if v_provider is null then raise exception 'Customer report not found.' using errcode='P0002'; end if;
 if p_create_compliance_event then
  insert into public.provider_compliance_events(provider_id,event_type,severity,summary,created_by)
  values(v_provider,'complaint_received',coalesce(v_severity,'medium'),left(v_summary,1000),v_actor);
  update public.providers set compliance_status='review_required' where id=v_provider and compliance_status='clear';
 end if;
 insert into public.audit_events(actor_user_id,action,entity_type,entity_id,metadata)
 values(v_actor,'provider.report.reviewed','provider_customer_report',p_report_id::text,
 jsonb_build_object('provider_id',v_provider,'status',p_status,'compliance_event_created',p_create_compliance_event));
end;
$function$;

CREATE OR REPLACE FUNCTION private.review_provider_verification(p_submission_id uuid, p_decision text, p_message text, p_valid_days integer)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_actor uuid:=(select auth.uid());v_sub public.provider_verification_submissions%rowtype;v_provider public.providers%rowtype;v_status text;v_expiry timestamptz;
begin
 if v_actor is null or not private.is_admin() then raise exception 'Administrator access required.' using errcode='42501'; end if;
 if p_decision not in ('verify','needs_information','reject','suspend','reinstate') then raise exception 'Invalid verification decision.' using errcode='22023'; end if;
 if p_decision in ('needs_information','reject','suspend') and nullif(btrim(coalesce(p_message,'')),'') is null then raise exception 'A clear explanation is required.' using errcode='22023'; end if;
 if p_decision='verify' and p_valid_days not between 30 and 1095 then raise exception 'Verification validity must be between 30 and 1095 days.' using errcode='22023'; end if;
 select * into v_sub from public.provider_verification_submissions where id=p_submission_id for update;
 if not found then raise exception 'Verification submission not found.' using errcode='P0002'; end if;
 select * into v_provider from public.providers where id=v_sub.provider_id for update;
 if p_decision='verify' then
  if exists(select 1 from public.provider_verification_documents d where d.submission_id=p_submission_id and d.review_status<>'accepted')
    or (select count(*) from public.provider_verification_documents d where d.submission_id=p_submission_id)<1 then raise exception 'Every submitted document must be reviewed and accepted first.' using errcode='23514'; end if;
  if exists(select 1 from public.provider_verification_documents d where d.submission_id=p_submission_id and d.expires_on is not null and d.expires_on<current_date) then raise exception 'Expired documents cannot support verification.' using errcode='23514'; end if;
  v_status:='verified';v_expiry:=now()+(p_valid_days||' days')::interval;
  update public.providers set status='verified',verified_at=now(),verification_status='verified',verification_expires_at=v_expiry,
   verification_message=null,verification_reviewed_at=now(),verification_reviewed_by=v_actor,compliance_status='clear',updated_at=now() where id=v_sub.provider_id;
  insert into public.provider_trust_public(provider_id,badge_status,verified_at,verified_until) values(v_sub.provider_id,'verified',now(),v_expiry)
   on conflict(provider_id) do update set badge_status='verified',verified_at=excluded.verified_at,verified_until=excluded.verified_until,updated_at=now();
  update public.provider_verification_submissions set status='verified',reviewed_by=v_actor,reviewed_at=now(),review_message=null,verified_until=v_expiry,updated_at=now() where id=p_submission_id;
 elsif p_decision='needs_information' then
  v_status:='needs_information';
  update public.providers set status=case when v_provider.status='verified' then 'draft' else v_provider.status end,
   verification_status='needs_information',verification_message=left(btrim(p_message),1000),verification_reviewed_at=now(),
   verification_reviewed_by=v_actor,updated_at=now() where id=v_sub.provider_id;
  if v_provider.status='verified' then
   delete from public.provider_trust_public where provider_id=v_sub.provider_id;
   update public.listings set status='hidden',published_at=null,updated_at=now() where provider_id=v_sub.provider_id and status='published';
  end if;
  update public.provider_verification_submissions set status='needs_information',reviewed_by=v_actor,reviewed_at=now(),review_message=left(btrim(p_message),1000),updated_at=now() where id=p_submission_id;
 elsif p_decision='reject' then
  v_status:='rejected';update public.providers set status='rejected',verification_status='rejected',verified_at=null,verification_message=left(btrim(p_message),1000),verification_reviewed_at=now(),verification_reviewed_by=v_actor,updated_at=now() where id=v_sub.provider_id;
  delete from public.provider_trust_public where provider_id=v_sub.provider_id;
  update public.listings set status='hidden',published_at=null,updated_at=now() where provider_id=v_sub.provider_id and status='published';
  update public.provider_verification_submissions set status='rejected',reviewed_by=v_actor,reviewed_at=now(),review_message=left(btrim(p_message),1000),updated_at=now() where id=p_submission_id;
 elsif p_decision='suspend' then
  v_status:='suspended';update public.providers set status='suspended',verification_status='suspended',compliance_status='suspended',verification_message=left(btrim(p_message),1000),verification_reviewed_at=now(),verification_reviewed_by=v_actor,updated_at=now() where id=v_sub.provider_id;
  delete from public.provider_trust_public where provider_id=v_sub.provider_id;
  update public.listings set status='hidden',published_at=null,updated_at=now() where provider_id=v_sub.provider_id and status='published';
  update public.provider_verification_submissions set status='suspended',reviewed_by=v_actor,reviewed_at=now(),review_message=left(btrim(p_message),1000),updated_at=now() where id=p_submission_id;
 elsif p_decision='reinstate' then
  if v_provider.verification_status<>'suspended' then raise exception 'Only suspended providers can be reinstated.' using errcode='23514'; end if;
  if v_provider.verification_expires_at is not null and v_provider.verification_expires_at<=now() then raise exception 'Verification expired; request new evidence instead of reinstating.' using errcode='23514'; end if;
  v_status:='verified';update public.providers set status='verified',verification_status='verified',compliance_status='clear',verification_message=null,verified_at=coalesce(verified_at,now()),verification_reviewed_at=now(),verification_reviewed_by=v_actor,updated_at=now() where id=v_sub.provider_id;
  insert into public.provider_trust_public(provider_id,badge_status,verified_at,verified_until) values(v_sub.provider_id,'verified',coalesce(v_provider.verified_at,now()),v_provider.verification_expires_at)
   on conflict(provider_id) do update set badge_status='verified',verified_at=excluded.verified_at,verified_until=excluded.verified_until,updated_at=now();
 end if;
 insert into public.audit_events(actor_user_id,action,entity_type,entity_id,metadata) values(v_actor,'provider.verification.'||p_decision,'provider',v_sub.provider_id::text,jsonb_build_object('submission_id',p_submission_id,'message',p_message,'valid_days',p_valid_days));
 return v_status;
end;
$function$;

CREATE OR REPLACE FUNCTION private.submit_provider_appeal(p_provider_id uuid, p_submission_id uuid, p_reason text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_actor uuid:=(select auth.uid()); v_id uuid;
begin
 if v_actor is null or not private.can_manage_provider(p_provider_id) then raise exception 'Provider owner access required.' using errcode='42501'; end if;
 if length(btrim(coalesce(p_reason,'')))<20 then raise exception 'Appeal explanation must be at least 20 characters.' using errcode='22023'; end if;
 if not exists(select 1 from public.provider_verification_submissions s where s.id=p_submission_id and s.provider_id=p_provider_id and s.status='rejected') then
  raise exception 'Only a rejected verification can be appealed.' using errcode='23514'; end if;
 insert into public.provider_verification_appeals(provider_id,submission_id,appellant_user_id,reason)
 values(p_provider_id,p_submission_id,v_actor,btrim(p_reason)) returning id into v_id;
 insert into public.audit_events(actor_user_id,action,entity_type,entity_id,metadata)
 values(v_actor,'provider.verification.appeal_submitted','provider_appeal',v_id::text,jsonb_build_object('provider_id',p_provider_id));
 return v_id;
end;
$function$;

CREATE OR REPLACE FUNCTION private.submit_provider_verification(p_provider_id uuid, p_representative_name text, p_representative_role text, p_operating_address text, p_operating_summary text, p_business_type text, p_registration_number text, p_website text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_actor uuid := (select auth.uid()); v_provider public.providers%rowtype;
 v_submission uuid; v_version integer; v_name text; v_reg text; v_email text; v_phone text;
begin
 if v_actor is null or not private.can_manage_provider(p_provider_id) then raise exception 'Provider owner access required.' using errcode='42501'; end if;
 select * into v_provider from public.providers where id=p_provider_id for update;
 if not found then raise exception 'Provider not found.' using errcode='P0002'; end if;
 if v_provider.status='suspended' or v_provider.verification_status='suspended' then raise exception 'Suspended providers cannot submit verification.' using errcode='23514'; end if;
 if v_provider.verification_status in ('submitted','under_review') then raise exception 'Your verification is already awaiting review.' using errcode='23514'; end if;
 if v_provider.verification_status='verified' and (v_provider.verification_expires_at is null or v_provider.verification_expires_at>now()) then raise exception 'Your current verification is still active.' using errcode='23514'; end if;
 if length(btrim(coalesce(p_representative_name,'')))<3 or length(btrim(coalesce(p_operating_address,'')))<5 or length(btrim(coalesce(p_operating_summary,'')))<20 then
  raise exception 'Complete representative, address and business description fields.' using errcode='22023'; end if;
 if not exists(select 1 from public.provider_verification_documents d where d.provider_id=p_provider_id and d.uploaded_by=v_actor and d.submission_id is null and d.document_type='identity' and d.review_status in ('pending','accepted')) then
  raise exception 'Upload representative identity evidence.' using errcode='23514'; end if;
 if not exists(select 1 from public.provider_verification_documents d where d.provider_id=p_provider_id and d.uploaded_by=v_actor and d.submission_id is null and d.document_type in ('business_registration','operating_permit','proof_of_address') and d.review_status in ('pending','accepted')) then
  raise exception 'Upload business registration, operating permit or proof of address.' using errcode='23514'; end if;
 if lower(btrim(p_representative_role)) not in ('owner','business owner','sole proprietor','director') and not exists(
  select 1 from public.provider_verification_documents d where d.provider_id=p_provider_id and d.uploaded_by=v_actor and d.submission_id is null and d.document_type='authorization_letter' and d.review_status in ('pending','accepted')
 ) then raise exception 'Upload an authorization letter for a non-owner representative.' using errcode='23514'; end if;
 v_version:=v_provider.verification_version+1;
 insert into public.provider_verification_submissions(provider_id,submitted_by,version,business_type,representative_name,representative_role,business_registration_number,business_website,operating_address,operating_summary)
 values(p_provider_id,v_actor,v_version,coalesce(nullif(p_business_type,''),'sole_proprietor'),btrim(p_representative_name),btrim(p_representative_role),nullif(btrim(p_registration_number),''),nullif(btrim(p_website),''),btrim(p_operating_address),btrim(p_operating_summary))
 returning id into v_submission;
 update public.provider_verification_documents set submission_id=v_submission where provider_id=p_provider_id and uploaded_by=v_actor and submission_id is null;
 update public.providers set verification_status='submitted',verification_submitted_at=now(),verification_message=null,verification_version=v_version,status='pending_review',updated_at=now() where id=p_provider_id;
 v_name:=lower(regexp_replace(btrim(v_provider.legal_name),'[^a-z0-9]+','','g'));
 v_reg:=nullif(lower(regexp_replace(coalesce(p_registration_number,''),'[^a-z0-9]+','','g')),'');
 v_email:=nullif(lower(btrim(coalesce(v_provider.contact_email,''))),'');
 v_phone:=nullif(regexp_replace(coalesce(v_provider.contact_phone,''),'[^0-9]','','g'),'');
 insert into public.provider_duplicate_flags(provider_id,matched_provider_id,match_type,match_value_hash)
 select p_provider_id,p.id,'business_name',encode(extensions.digest(v_name,'sha256'),'hex') from public.providers p
 where p.id<>p_provider_id and v_name<>'' and lower(regexp_replace(btrim(p.legal_name),'[^a-z0-9]+','','g'))=v_name on conflict do nothing;
 if v_reg is not null then
  insert into public.provider_duplicate_flags(provider_id,matched_provider_id,match_type,match_value_hash)
  select p_provider_id,s.provider_id,'registration_number',encode(extensions.digest(v_reg,'sha256'),'hex') from public.provider_verification_submissions s
  where s.provider_id<>p_provider_id and nullif(lower(regexp_replace(coalesce(s.business_registration_number,''),'[^a-z0-9]+','','g')),'')=v_reg on conflict do nothing;
 end if;
 if v_email is not null then
  insert into public.provider_duplicate_flags(provider_id,matched_provider_id,match_type,match_value_hash)
  select p_provider_id,p.id,'email',encode(extensions.digest(v_email,'sha256'),'hex') from public.providers p
  where p.id<>p_provider_id and lower(btrim(coalesce(p.contact_email,'')))=v_email on conflict do nothing;
 end if;
 if v_phone is not null then
  insert into public.provider_duplicate_flags(provider_id,matched_provider_id,match_type,match_value_hash)
  select p_provider_id,p.id,'phone',encode(extensions.digest(v_phone,'sha256'),'hex') from public.providers p
  where p.id<>p_provider_id and regexp_replace(coalesce(p.contact_phone,''),'[^0-9]','','g')=v_phone on conflict do nothing;
 end if;
 insert into public.audit_events(actor_user_id,action,entity_type,entity_id,metadata) values(v_actor,'provider.verification.submitted','provider',p_provider_id::text,jsonb_build_object('submission_id',v_submission,'version',v_version));
 return v_submission;
end;
$function$;

CREATE OR REPLACE FUNCTION public.create_provider_inspection(p_provider_id uuid, p_type text, p_scheduled_at timestamp with time zone DEFAULT NULL::timestamp with time zone, p_findings text DEFAULT NULL::text, p_status text DEFAULT 'scheduled'::text, p_corrective_actions text DEFAULT NULL::text, p_next_review_at timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS uuid
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select private.create_provider_inspection(p_provider_id,p_type,p_scheduled_at,p_findings,p_status,p_corrective_actions,p_next_review_at); $function$;

CREATE OR REPLACE FUNCTION public.create_provider_report(p_provider_id uuid, p_listing_id uuid, p_category text, p_description text)
 RETURNS uuid
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select private.create_provider_report(p_provider_id,p_listing_id,p_category,p_description); $function$;

CREATE OR REPLACE FUNCTION public.moderate_provider_listing(p_listing_id uuid, p_decision text, p_review_message text DEFAULT NULL::text)
 RETURNS text
 LANGUAGE sql
 SET search_path TO ''
AS $function$
  select private.moderate_provider_listing(p_listing_id, p_decision, p_review_message);
$function$;

CREATE OR REPLACE FUNCTION public.register_provider_verification_document(p_provider_id uuid, p_storage_path text, p_filename text, p_mime_type text, p_size bigint, p_document_type text, p_issuer text DEFAULT NULL::text, p_reference_last4 text DEFAULT NULL::text, p_issued_on date DEFAULT NULL::date, p_expires_on date DEFAULT NULL::date)
 RETURNS uuid
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select private.register_provider_verification_document(p_provider_id,p_storage_path,p_filename,p_mime_type,p_size,
 p_document_type,p_issuer,p_reference_last4,p_issued_on,p_expires_on); $function$;

CREATE OR REPLACE FUNCTION public.reinstate_provider(p_provider_id uuid, p_note text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select private.reinstate_provider(p_provider_id,p_note); $function$;

CREATE OR REPLACE FUNCTION public.resolve_provider_compliance(p_event_id uuid, p_status text, p_note text DEFAULT NULL::text, p_restriction text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select private.resolve_provider_compliance(p_event_id,p_status,p_note,p_restriction); $function$;

CREATE OR REPLACE FUNCTION public.resolve_provider_duplicate_flag(p_flag_id uuid, p_status text, p_note text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select private.resolve_provider_duplicate_flag(p_flag_id,p_status,p_note); $function$;

CREATE OR REPLACE FUNCTION public.review_provider_appeal(p_appeal_id uuid, p_decision text, p_response text)
 RETURNS void
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select private.review_provider_appeal(p_appeal_id,p_decision,p_response); $function$;

CREATE OR REPLACE FUNCTION public.review_provider_document(p_document_id uuid, p_decision text, p_message text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select private.review_provider_document(p_document_id,p_decision,p_message); $function$;

CREATE OR REPLACE FUNCTION public.review_provider_report(p_report_id uuid, p_status text, p_severity text DEFAULT NULL::text, p_admin_notes text DEFAULT NULL::text, p_create_compliance_event boolean DEFAULT false)
 RETURNS void
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select private.review_provider_report(p_report_id,p_status,p_severity,p_admin_notes,p_create_compliance_event); $function$;

CREATE OR REPLACE FUNCTION public.review_provider_verification(p_submission_id uuid, p_decision text, p_message text DEFAULT NULL::text, p_valid_days integer DEFAULT 365)
 RETURNS text
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select private.review_provider_verification(p_submission_id,p_decision,p_message,p_valid_days); $function$;

CREATE OR REPLACE FUNCTION public.run_provider_compliance_sweep()
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if not private.is_admin() then raise exception 'Administrator access required.' using errcode='42501'; end if;
 return private.expire_provider_documents();
end;
$function$;

CREATE OR REPLACE FUNCTION public.submit_provider_appeal(p_provider_id uuid, p_submission_id uuid, p_reason text)
 RETURNS uuid
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select private.submit_provider_appeal(p_provider_id,p_submission_id,p_reason); $function$;

CREATE OR REPLACE FUNCTION public.submit_provider_verification(p_provider_id uuid, p_representative_name text, p_representative_role text, p_operating_address text, p_operating_summary text, p_business_type text DEFAULT 'sole_proprietor'::text, p_registration_number text DEFAULT NULL::text, p_website text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select private.submit_provider_verification(p_provider_id,p_representative_name,p_representative_role,
 p_operating_address,p_operating_summary,p_business_type,p_registration_number,p_website); $function$;

revoke all on function private.create_provider_inspection(p_provider_id uuid, p_type text, p_scheduled_at timestamp with time zone, p_findings text, p_status text, p_corrective_actions text, p_next_review_at timestamp with time zone) from public,anon;
grant execute on function private.create_provider_inspection(p_provider_id uuid, p_type text, p_scheduled_at timestamp with time zone, p_findings text, p_status text, p_corrective_actions text, p_next_review_at timestamp with time zone) to authenticated;
revoke all on function private.create_provider_report(p_provider_id uuid, p_listing_id uuid, p_category text, p_description text) from public,anon;
grant execute on function private.create_provider_report(p_provider_id uuid, p_listing_id uuid, p_category text, p_description text) to authenticated;
revoke all on function private.expire_provider_documents() from public,anon;
grant execute on function private.expire_provider_documents() to authenticated;
revoke all on function private.is_admin() from public,anon;
grant execute on function private.is_admin() to authenticated;
revoke all on function private.moderate_provider_listing(p_listing_id uuid, p_decision text, p_review_message text) from public,anon;
grant execute on function private.moderate_provider_listing(p_listing_id uuid, p_decision text, p_review_message text) to authenticated;
revoke all on function private.register_provider_verification_document(p_provider_id uuid, p_storage_path text, p_filename text, p_mime_type text, p_size bigint, p_document_type text, p_issuer text, p_reference_last4 text, p_issued_on date, p_expires_on date) from public,anon;
grant execute on function private.register_provider_verification_document(p_provider_id uuid, p_storage_path text, p_filename text, p_mime_type text, p_size bigint, p_document_type text, p_issuer text, p_reference_last4 text, p_issued_on date, p_expires_on date) to authenticated;
revoke all on function private.reinstate_provider(p_provider_id uuid, p_note text) from public,anon;
grant execute on function private.reinstate_provider(p_provider_id uuid, p_note text) to authenticated;
revoke all on function private.resolve_provider_compliance(p_event_id uuid, p_status text, p_note text, p_restriction text) from public,anon;
grant execute on function private.resolve_provider_compliance(p_event_id uuid, p_status text, p_note text, p_restriction text) to authenticated;
revoke all on function private.resolve_provider_duplicate_flag(p_flag_id uuid, p_status text, p_note text) from public,anon;
grant execute on function private.resolve_provider_duplicate_flag(p_flag_id uuid, p_status text, p_note text) to authenticated;
revoke all on function private.review_provider_appeal(p_appeal_id uuid, p_decision text, p_response text) from public,anon;
grant execute on function private.review_provider_appeal(p_appeal_id uuid, p_decision text, p_response text) to authenticated;
revoke all on function private.review_provider_document(p_document_id uuid, p_decision text, p_message text) from public,anon;
grant execute on function private.review_provider_document(p_document_id uuid, p_decision text, p_message text) to authenticated;
revoke all on function private.review_provider_report(p_report_id uuid, p_status text, p_severity text, p_admin_notes text, p_create_compliance_event boolean) from public,anon;
grant execute on function private.review_provider_report(p_report_id uuid, p_status text, p_severity text, p_admin_notes text, p_create_compliance_event boolean) to authenticated;
revoke all on function private.review_provider_verification(p_submission_id uuid, p_decision text, p_message text, p_valid_days integer) from public,anon;
grant execute on function private.review_provider_verification(p_submission_id uuid, p_decision text, p_message text, p_valid_days integer) to authenticated;
revoke all on function private.submit_provider_appeal(p_provider_id uuid, p_submission_id uuid, p_reason text) from public,anon;
grant execute on function private.submit_provider_appeal(p_provider_id uuid, p_submission_id uuid, p_reason text) to authenticated;
revoke all on function private.submit_provider_verification(p_provider_id uuid, p_representative_name text, p_representative_role text, p_operating_address text, p_operating_summary text, p_business_type text, p_registration_number text, p_website text) from public,anon;
grant execute on function private.submit_provider_verification(p_provider_id uuid, p_representative_name text, p_representative_role text, p_operating_address text, p_operating_summary text, p_business_type text, p_registration_number text, p_website text) to authenticated;
revoke all on function public.create_provider_inspection(p_provider_id uuid, p_type text, p_scheduled_at timestamp with time zone, p_findings text, p_status text, p_corrective_actions text, p_next_review_at timestamp with time zone) from public,anon;
grant execute on function public.create_provider_inspection(p_provider_id uuid, p_type text, p_scheduled_at timestamp with time zone, p_findings text, p_status text, p_corrective_actions text, p_next_review_at timestamp with time zone) to authenticated;
revoke all on function public.create_provider_report(p_provider_id uuid, p_listing_id uuid, p_category text, p_description text) from public,anon;
grant execute on function public.create_provider_report(p_provider_id uuid, p_listing_id uuid, p_category text, p_description text) to authenticated;
revoke all on function public.moderate_provider_listing(p_listing_id uuid, p_decision text, p_review_message text) from public,anon;
grant execute on function public.moderate_provider_listing(p_listing_id uuid, p_decision text, p_review_message text) to authenticated;
revoke all on function public.register_provider_verification_document(p_provider_id uuid, p_storage_path text, p_filename text, p_mime_type text, p_size bigint, p_document_type text, p_issuer text, p_reference_last4 text, p_issued_on date, p_expires_on date) from public,anon;
grant execute on function public.register_provider_verification_document(p_provider_id uuid, p_storage_path text, p_filename text, p_mime_type text, p_size bigint, p_document_type text, p_issuer text, p_reference_last4 text, p_issued_on date, p_expires_on date) to authenticated;
revoke all on function public.reinstate_provider(p_provider_id uuid, p_note text) from public,anon;
grant execute on function public.reinstate_provider(p_provider_id uuid, p_note text) to authenticated;
revoke all on function public.resolve_provider_compliance(p_event_id uuid, p_status text, p_note text, p_restriction text) from public,anon;
grant execute on function public.resolve_provider_compliance(p_event_id uuid, p_status text, p_note text, p_restriction text) to authenticated;
revoke all on function public.resolve_provider_duplicate_flag(p_flag_id uuid, p_status text, p_note text) from public,anon;
grant execute on function public.resolve_provider_duplicate_flag(p_flag_id uuid, p_status text, p_note text) to authenticated;
revoke all on function public.review_provider_appeal(p_appeal_id uuid, p_decision text, p_response text) from public,anon;
grant execute on function public.review_provider_appeal(p_appeal_id uuid, p_decision text, p_response text) to authenticated;
revoke all on function public.review_provider_document(p_document_id uuid, p_decision text, p_message text) from public,anon;
grant execute on function public.review_provider_document(p_document_id uuid, p_decision text, p_message text) to authenticated;
revoke all on function public.review_provider_report(p_report_id uuid, p_status text, p_severity text, p_admin_notes text, p_create_compliance_event boolean) from public,anon;
grant execute on function public.review_provider_report(p_report_id uuid, p_status text, p_severity text, p_admin_notes text, p_create_compliance_event boolean) to authenticated;
revoke all on function public.review_provider_verification(p_submission_id uuid, p_decision text, p_message text, p_valid_days integer) from public,anon;
grant execute on function public.review_provider_verification(p_submission_id uuid, p_decision text, p_message text, p_valid_days integer) to authenticated;
revoke all on function public.run_provider_compliance_sweep() from public,anon;
grant execute on function public.run_provider_compliance_sweep() to authenticated;
revoke all on function public.submit_provider_appeal(p_provider_id uuid, p_submission_id uuid, p_reason text) from public,anon;
grant execute on function public.submit_provider_appeal(p_provider_id uuid, p_submission_id uuid, p_reason text) to authenticated;
revoke all on function public.submit_provider_verification(p_provider_id uuid, p_representative_name text, p_representative_role text, p_operating_address text, p_operating_summary text, p_business_type text, p_registration_number text, p_website text) from public,anon;
grant execute on function public.submit_provider_verification(p_provider_id uuid, p_representative_name text, p_representative_role text, p_operating_address text, p_operating_summary text, p_business_type text, p_registration_number text, p_website text) to authenticated;

-- The public SECURITY INVOKER wrapper calls this private implementation as the authenticated caller.
revoke all on function private.create_provider_inspection(uuid,text,timestamptz,text,text,text,timestamptz) from public,anon;
grant execute on function private.create_provider_inspection(uuid,text,timestamptz,text,text,text,timestamptz) to authenticated;

-- Grant private RPC execution only after every implementation exists.
-- Each SECURITY DEFINER implementation performs its own authorization checks.
revoke all on function private.register_provider_verification_document(uuid,text,text,text,bigint,text,text,text,date,date) from public,anon;
grant execute on function private.register_provider_verification_document(uuid,text,text,text,bigint,text,text,text,date,date) to authenticated;
revoke all on function private.review_provider_document(uuid,text,text) from public,anon;
grant execute on function private.review_provider_document(uuid,text,text) to authenticated;
revoke all on function private.review_provider_verification(uuid,text,text,integer) from public,anon;
grant execute on function private.review_provider_verification(uuid,text,text,integer) to authenticated;
revoke all on function private.create_provider_inspection(uuid,text,timestamptz,text,text,text,timestamptz) from public,anon;
grant execute on function private.create_provider_inspection(uuid,text,timestamptz,text,text,text,timestamptz) to authenticated;
revoke all on function private.resolve_provider_compliance(uuid,text,text,text) from public,anon;
grant execute on function private.resolve_provider_compliance(uuid,text,text,text) to authenticated;
revoke all on function private.review_provider_report(uuid,text,text,text,boolean) from public,anon;
grant execute on function private.review_provider_report(uuid,text,text,text,boolean) to authenticated;
revoke all on function private.review_provider_appeal(uuid,text,text) from public,anon;
grant execute on function private.review_provider_appeal(uuid,text,text) to authenticated;
revoke all on function private.submit_provider_appeal(uuid,uuid,text) from public,anon;
grant execute on function private.submit_provider_appeal(uuid,uuid,text) to authenticated;
revoke all on function private.create_provider_report(uuid,uuid,text,text) from public,anon;
grant execute on function private.create_provider_report(uuid,uuid,text,text) to authenticated;
revoke all on function private.resolve_provider_duplicate_flag(uuid,text,text) from public,anon;
grant execute on function private.resolve_provider_duplicate_flag(uuid,text,text) to authenticated;
revoke all on function private.reinstate_provider(uuid,text) from public,anon;
grant execute on function private.reinstate_provider(uuid,text) to authenticated;
revoke all on function private.expire_provider_documents() from public,anon;
grant execute on function private.expire_provider_documents() to authenticated;
