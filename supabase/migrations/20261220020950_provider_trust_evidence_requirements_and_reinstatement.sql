-- Require identity evidence plus a business document; non-owner representatives must provide authorization.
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
 if not exists(select 1 from public.provider_verification_documents d where d.provider_id=p_provider_id and d.uploaded_by=v_actor and d.submission_id is null and d.document_type='identity' and d.review_status in ('pending','accepted')) then raise exception 'Upload representative identity evidence.' using errcode='23514'; end if;
 if not exists(select 1 from public.provider_verification_documents d where d.provider_id=p_provider_id and d.uploaded_by=v_actor and d.submission_id is null and d.document_type in ('business_registration','operating_permit','proof_of_address') and d.review_status in ('pending','accepted')) then raise exception 'Upload business registration, operating permit or proof of address.' using errcode='23514'; end if;
 if lower(btrim(p_representative_role)) not in ('owner','business owner','sole proprietor','director') and not exists(select 1 from public.provider_verification_documents d where d.provider_id=p_provider_id and d.uploaded_by=v_actor and d.submission_id is null and d.document_type='authorization_letter' and d.review_status in ('pending','accepted')) then raise exception 'Upload an authorization letter for a non-owner representative.' using errcode='23514'; end if;
 v_version:=v_provider.verification_version+1;
 insert into public.provider_verification_submissions(provider_id,submitted_by,version,business_type,representative_name,representative_role,business_registration_number,business_website,operating_address,operating_summary)
 values(p_provider_id,v_actor,v_version,coalesce(nullif(p_business_type,''),'sole_proprietor'),btrim(p_representative_name),btrim(p_representative_role),nullif(btrim(p_registration_number),''),nullif(btrim(p_website),''),btrim(p_operating_address),btrim(p_operating_summary)) returning id into v_submission;
 update public.provider_verification_documents set submission_id=v_submission where provider_id=p_provider_id and uploaded_by=v_actor and submission_id is null;
 update public.providers set verification_status='submitted',verification_submitted_at=now(),verification_message=null,verification_version=v_version,status='pending_review',updated_at=now() where id=p_provider_id;
 v_name:=lower(regexp_replace(btrim(v_provider.legal_name),'[^a-z0-9]+','','g'));v_reg:=nullif(lower(regexp_replace(coalesce(p_registration_number,''),'[^a-z0-9]+','','g')),'');
 v_email:=nullif(lower(btrim(coalesce(v_provider.contact_email,''))),'');v_phone:=nullif(regexp_replace(coalesce(v_provider.contact_phone,''),'[^0-9]','','g'),'');
 insert into public.provider_duplicate_flags(provider_id,matched_provider_id,match_type,match_value_hash) select p_provider_id,p.id,'business_name',encode(extensions.digest(v_name,'sha256'),'hex') from public.providers p where p.id<>p_provider_id and v_name<>'' and lower(regexp_replace(btrim(p.legal_name),'[^a-z0-9]+','','g'))=v_name on conflict do nothing;
 if v_reg is not null then insert into public.provider_duplicate_flags(provider_id,matched_provider_id,match_type,match_value_hash) select p_provider_id,s.provider_id,'registration_number',encode(extensions.digest(v_reg,'sha256'),'hex') from public.provider_verification_submissions s where s.provider_id<>p_provider_id and nullif(lower(regexp_replace(coalesce(s.business_registration_number,''),'[^a-z0-9]+','','g')),'')=v_reg on conflict do nothing; end if;
 if v_email is not null then insert into public.provider_duplicate_flags(provider_id,matched_provider_id,match_type,match_value_hash) select p_provider_id,p.id,'email',encode(extensions.digest(v_email,'sha256'),'hex') from public.providers p where p.id<>p_provider_id and lower(btrim(coalesce(p.contact_email,'')))=v_email on conflict do nothing; end if;
 if v_phone is not null then insert into public.provider_duplicate_flags(provider_id,matched_provider_id,match_type,match_value_hash) select p_provider_id,p.id,'phone',encode(extensions.digest(v_phone,'sha256'),'hex') from public.providers p where p.id<>p_provider_id and regexp_replace(coalesce(p.contact_phone,''),'[^0-9]','','g')=v_phone on conflict do nothing; end if;
 insert into public.audit_events(actor_user_id,action,entity_type,entity_id,metadata) values(v_actor,'provider.verification.submitted','provider',p_provider_id::text,jsonb_build_object('submission_id',v_submission,'version',v_version));
 return v_submission;
end; $$;
revoke all on function private.submit_provider_verification(uuid,text,text,text,text,text,text,text) from public,anon;
grant execute on function private.submit_provider_verification(uuid,text,text,text,text,text,text,text) to authenticated;

create or replace function private.reinstate_provider(p_provider_id uuid,p_note text)
returns void language plpgsql security definer set search_path=''
as $$
declare v_actor uuid:=(select auth.uid());v_provider public.providers%rowtype;
begin
 if v_actor is null or not private.is_admin() then raise exception 'Administrator access required.' using errcode='42501'; end if;
 select * into v_provider from public.providers where id=p_provider_id for update;
 if not found then raise exception 'Provider not found.' using errcode='P0002'; end if;
 if v_provider.verification_status<>'suspended' then raise exception 'Provider is not suspended.' using errcode='23514'; end if;
 if v_provider.verification_expires_at is not null and v_provider.verification_expires_at<now() then raise exception 'Verification expired; request new evidence instead of reinstating.' using errcode='23514'; end if;
 update public.providers set status='verified',verification_status='verified',compliance_status='clear',verification_message=null,updated_at=now() where id=p_provider_id;
 insert into public.provider_trust_public(provider_id,badge_status,verified_at,verified_until) values(p_provider_id,'verified',v_provider.verified_at,v_provider.verification_expires_at)
 on conflict(provider_id) do update set badge_status='verified',verified_at=excluded.verified_at,verified_until=excluded.verified_until,updated_at=now();
 insert into public.audit_events(actor_user_id,action,entity_type,entity_id,metadata) values(v_actor,'provider.reinstated','provider',p_provider_id::text,jsonb_build_object('note',p_note));
end; $$;
revoke all on function private.reinstate_provider(uuid,text) from public,anon,authenticated;
create or replace function public.reinstate_provider(p_provider_id uuid,p_note text default null)
returns void language sql security invoker set search_path=''
as $$ select private.reinstate_provider(p_provider_id,p_note); $$;
revoke all on function public.reinstate_provider(uuid,text) from public,anon;
grant execute on function public.reinstate_provider(uuid,text) to authenticated;
