-- Keep provider-generated trust state separate from ordinary profile updates.
drop policy if exists "signed in customer can report provider" on public.provider_customer_reports;
revoke insert on public.provider_customer_reports,public.provider_verification_appeals from authenticated;
grant select on public.provider_customer_reports to authenticated;
drop policy if exists "provider owner submits appeal" on public.provider_verification_appeals;

create or replace function private.submit_provider_verification(p_provider_id uuid,p_representative_name text,p_representative_role text,p_operating_address text,p_operating_summary text,p_business_type text,p_registration_number text,p_website text)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_actor uuid:=(select auth.uid());v_provider public.providers%rowtype;v_submission uuid;v_version integer;v_name text;v_reg text;v_email text;v_phone text;
begin
 if v_actor is null or not private.can_manage_provider(p_provider_id) then raise exception 'Provider owner access required.' using errcode='42501'; end if;
 select * into v_provider from public.providers where id=p_provider_id for update;
 if not found then raise exception 'Provider not found.' using errcode='P0002'; end if;
 if v_provider.status='suspended' or v_provider.verification_status='suspended' then raise exception 'Suspended providers cannot submit verification.' using errcode='23514'; end if;
 if v_provider.verification_status in ('submitted','under_review') then raise exception 'Your verification is already awaiting review.' using errcode='23514'; end if;
 if v_provider.verification_status='verified' and (v_provider.verification_expires_at is null or v_provider.verification_expires_at>now()) then raise exception 'Your current verification is still active.' using errcode='23514'; end if;
 if length(btrim(coalesce(p_representative_name,'')))<3 or length(btrim(coalesce(p_operating_address,'')))<5 or length(btrim(coalesce(p_operating_summary,'')))<20 then raise exception 'Complete representative, address and business description fields.' using errcode='22023'; end if;
 if not exists(select 1 from public.provider_verification_documents d where d.provider_id=p_provider_id and d.uploaded_by=v_actor and d.submission_id is null and d.review_status in ('pending','accepted')) then raise exception 'Upload at least one verification document before submitting.' using errcode='23514'; end if;
 v_version:=v_provider.verification_version+1;
 insert into public.provider_verification_submissions(provider_id,submitted_by,version,business_type,representative_name,representative_role,business_registration_number,business_website,operating_address,operating_summary)
 values(p_provider_id,v_actor,v_version,coalesce(nullif(p_business_type,''),'sole_proprietor'),btrim(p_representative_name),btrim(p_representative_role),nullif(btrim(p_registration_number),''),nullif(btrim(p_website),''),btrim(p_operating_address),btrim(p_operating_summary)) returning id into v_submission;
 update public.provider_verification_documents set submission_id=v_submission where provider_id=p_provider_id and uploaded_by=v_actor and submission_id is null;
 update public.providers set verification_status='submitted',verification_submitted_at=now(),verification_message=null,verification_version=v_version,status='pending_review',updated_at=now() where id=p_provider_id;
 v_name:=lower(regexp_replace(btrim(v_provider.legal_name),'[^a-z0-9]+','','g'));v_reg:=nullif(lower(regexp_replace(coalesce(p_registration_number,''),'[^a-z0-9]+','','g')),'');
 v_email:=nullif(lower(btrim(coalesce(v_provider.contact_email,''))),'');v_phone:=nullif(regexp_replace(coalesce(v_provider.contact_phone,''),'[^0-9]','','g'),'');
 insert into public.provider_duplicate_flags(provider_id,matched_provider_id,match_type,match_value_hash)
 select p_provider_id,p.id,'business_name',encode(extensions.digest(v_name,'sha256'),'hex') from public.providers p where p.id<>p_provider_id and v_name<>'' and lower(regexp_replace(btrim(p.legal_name),'[^a-z0-9]+','','g'))=v_name on conflict do nothing;
 if v_reg is not null then insert into public.provider_duplicate_flags(provider_id,matched_provider_id,match_type,match_value_hash)
 select p_provider_id,s.provider_id,'registration_number',encode(extensions.digest(v_reg,'sha256'),'hex') from public.provider_verification_submissions s where s.provider_id<>p_provider_id and nullif(lower(regexp_replace(coalesce(s.business_registration_number,''),'[^a-z0-9]+','','g')),'')=v_reg on conflict do nothing; end if;
 if v_email is not null then insert into public.provider_duplicate_flags(provider_id,matched_provider_id,match_type,match_value_hash)
 select p_provider_id,p.id,'email',encode(extensions.digest(v_email,'sha256'),'hex') from public.providers p where p.id<>p_provider_id and lower(btrim(coalesce(p.contact_email,'')))=v_email on conflict do nothing; end if;
 if v_phone is not null then insert into public.provider_duplicate_flags(provider_id,matched_provider_id,match_type,match_value_hash)
 select p_provider_id,p.id,'phone',encode(extensions.digest(v_phone,'sha256'),'hex') from public.providers p where p.id<>p_provider_id and regexp_replace(coalesce(p.contact_phone,''),'[^0-9]','','g')=v_phone on conflict do nothing; end if;
 insert into public.audit_events(actor_user_id,action,entity_type,entity_id,metadata) values(v_actor,'provider.verification.submitted','provider',p_provider_id::text,jsonb_build_object('submission_id',v_submission,'version',v_version));
 return v_submission;
end; $$;
revoke all on function private.submit_provider_verification(uuid,text,text,text,text,text,text,text) from public,anon;
grant execute on function private.submit_provider_verification(uuid,text,text,text,text,text,text,text) to authenticated;

create or replace function private.review_provider_verification(p_submission_id uuid,p_decision text,p_message text,p_valid_days integer)
returns text language plpgsql security definer set search_path=''
as $$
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
  if exists(select 1 from public.provider_verification_documents d where d.submission_id=p_submission_id and d.review_status<>'accepted') or (select count(*) from public.provider_verification_documents d where d.submission_id=p_submission_id)<1 then raise exception 'Every submitted document must be reviewed and accepted first.' using errcode='23514'; end if;
  if exists(select 1 from public.provider_verification_documents d where d.submission_id=p_submission_id and d.expires_on is not null and d.expires_on<current_date) then raise exception 'Expired documents cannot support verification.' using errcode='23514'; end if;
  v_status:='verified';v_expiry:=now()+(p_valid_days||' days')::interval;
  update public.providers set status='verified',verified_at=now(),verification_status='verified',verification_expires_at=v_expiry,verification_message=null,verification_reviewed_at=now(),verification_reviewed_by=v_actor,compliance_status='clear',updated_at=now() where id=v_sub.provider_id;
  insert into public.provider_trust_public(provider_id,badge_status,verified_at,verified_until) values(v_sub.provider_id,'verified',now(),v_expiry)
  on conflict(provider_id) do update set badge_status='verified',verified_at=excluded.verified_at,verified_until=excluded.verified_until,updated_at=now();
  update public.provider_verification_submissions set status='verified',reviewed_by=v_actor,reviewed_at=now(),review_message=null,verified_until=v_expiry,updated_at=now() where id=p_submission_id;
 elsif p_decision='needs_information' then
  v_status:='needs_information';update public.providers set verification_status='needs_information',verification_message=left(btrim(p_message),1000),verification_reviewed_at=now(),verification_reviewed_by=v_actor,updated_at=now() where id=v_sub.provider_id;
  update public.provider_verification_submissions set status='needs_information',reviewed_by=v_actor,reviewed_at=now(),review_message=left(btrim(p_message),1000),updated_at=now() where id=p_submission_id;
 elsif p_decision='reject' then
  v_status:='rejected';update public.providers set status='rejected',verification_status='rejected',verified_at=null,verification_message=left(btrim(p_message),1000),verification_reviewed_at=now(),verification_reviewed_by=v_actor,updated_at=now() where id=v_sub.provider_id;
  delete from public.provider_trust_public where provider_id=v_sub.provider_id;
  update public.listings set status='hidden',published_at=null,updated_at=now() where provider_id=v_sub.provider_id and status='published';
 elsif p_decision='suspend' then
  v_status:='suspended';update public.providers set status='suspended',verification_status='suspended',compliance_status='suspended',verification_message=left(btrim(p_message),1000),verification_reviewed_at=now(),verification_reviewed_by=v_actor,updated_at=now() where id=v_sub.provider_id;
  delete from public.provider_trust_public where provider_id=v_sub.provider_id;
  update public.listings set status='hidden',published_at=null,updated_at=now() where provider_id=v_sub.provider_id and status='published';
 elsif p_decision='reinstate' then
  if v_provider.verification_status<>'suspended' then raise exception 'Only suspended providers can be reinstated.' using errcode='23514'; end if;
  v_status:='verified';update public.providers set status='verified',verification_status='verified',compliance_status='clear',verification_message=null,verified_at=coalesce(verified_at,now()),verification_reviewed_at=now(),verification_reviewed_by=v_actor,updated_at=now() where id=v_sub.provider_id;
  insert into public.provider_trust_public(provider_id,badge_status,verified_at,verified_until) values(v_sub.provider_id,'verified',coalesce(v_provider.verified_at,now()),v_provider.verification_expires_at)
  on conflict(provider_id) do update set badge_status='verified',verified_at=excluded.verified_at,verified_until=excluded.verified_until,updated_at=now();
 end if;
 insert into public.audit_events(actor_user_id,action,entity_type,entity_id,metadata) values(v_actor,'provider.verification.'||p_decision,'provider',v_sub.provider_id::text,jsonb_build_object('submission_id',p_submission_id,'message',p_message,'valid_days',p_valid_days));
 return v_status;
end; $$;
revoke all on function private.review_provider_verification(uuid,text,text,integer) from public,anon,authenticated;

-- Daily expiry and compliance operations use the private functions and are not callable by visitors.
