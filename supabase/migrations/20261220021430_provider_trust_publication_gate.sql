-- Listing publication is gated on current verification and clear compliance, not merely a legacy provider.status flag.
create or replace function private.moderate_provider_listing(p_listing_id uuid,p_decision text,p_review_message text)
returns text language plpgsql security definer set search_path=''
as $$
declare v_actor_id uuid:=(select auth.uid());v_listing public.listings%rowtype;v_provider public.providers%rowtype;v_next_status text;v_published_at timestamptz;v_message text:=nullif(left(btrim(coalesce(p_review_message,'')),1000),'');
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
  if v_provider.status<>'verified' or v_provider.verification_status<>'verified' or v_provider.verified_at is null
    or v_provider.verification_expires_at is null or v_provider.verification_expires_at<=now()
    or v_provider.compliance_status<>'clear' then
   raise exception 'The provider must have current verification and clear compliance before this listing can be published.' using errcode='23514';
  end if;
  v_next_status:='published';v_published_at:=now();
 elsif p_decision='needs_changes' then v_next_status:='needs_changes';v_published_at:=null;
 else v_next_status:='rejected';v_published_at:=null; end if;
 update public.listings set status=v_next_status,published_at=v_published_at,review_message=v_message,reviewed_at=now(),reviewed_by=v_actor_id,updated_at=now() where id=p_listing_id;
 insert into public.audit_events(actor_user_id,action,entity_type,entity_id,metadata)
 values(v_actor_id,case p_decision when 'publish' then 'listing.published' when 'needs_changes' then 'listing.changes_requested' else 'listing.rejected' end,'listing',p_listing_id::text,
 jsonb_build_object('provider_id',v_listing.provider_id,'previous_status',v_listing.status,'new_status',v_next_status,'review_message',v_message));
 return v_next_status;
end; $$;
revoke all on function private.moderate_provider_listing(uuid,text,text) from public,anon;
grant execute on function private.moderate_provider_listing(uuid,text,text) to authenticated;

-- If an already verified provider is asked for new evidence, pause their public trust badge and published listings until the review is complete.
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
  insert into public.provider_trust_public(provider_id,badge_status,verified_at,verified_until) values(v_sub.provider_id,'verified',now(),v_expiry) on conflict(provider_id) do update set badge_status='verified',verified_at=excluded.verified_at,verified_until=excluded.verified_until,updated_at=now();
  update public.provider_verification_submissions set status='verified',reviewed_by=v_actor,reviewed_at=now(),review_message=null,verified_until=v_expiry,updated_at=now() where id=p_submission_id;
 elsif p_decision='needs_information' then
  v_status:='needs_information';
  update public.providers set status=case when v_provider.status='verified' then 'draft' else v_provider.status end,verification_status='needs_information',verification_message=left(btrim(p_message),1000),verification_reviewed_at=now(),verification_reviewed_by=v_actor,updated_at=now() where id=v_sub.provider_id;
  if v_provider.status='verified' then delete from public.provider_trust_public where provider_id=v_sub.provider_id; update public.listings set status='hidden',published_at=null,updated_at=now() where provider_id=v_sub.provider_id and status='published'; end if;
  update public.provider_verification_submissions set status='needs_information',reviewed_by=v_actor,reviewed_at=now(),review_message=left(btrim(p_message),1000),updated_at=now() where id=p_submission_id;
 elsif p_decision='reject' then
  v_status:='rejected';update public.providers set status='rejected',verification_status='rejected',verified_at=null,verification_message=left(btrim(p_message),1000),verification_reviewed_at=now(),verification_reviewed_by=v_actor,updated_at=now() where id=v_sub.provider_id;
  delete from public.provider_trust_public where provider_id=v_sub.provider_id;update public.listings set status='hidden',published_at=null,updated_at=now() where provider_id=v_sub.provider_id and status='published';
  update public.provider_verification_submissions set status='rejected',reviewed_by=v_actor,reviewed_at=now(),review_message=left(btrim(p_message),1000),updated_at=now() where id=p_submission_id;
 elsif p_decision='suspend' then
  v_status:='suspended';update public.providers set status='suspended',verification_status='suspended',compliance_status='suspended',verification_message=left(btrim(p_message),1000),verification_reviewed_at=now(),verification_reviewed_by=v_actor,updated_at=now() where id=v_sub.provider_id;
  delete from public.provider_trust_public where provider_id=v_sub.provider_id;update public.listings set status='hidden',published_at=null,updated_at=now() where provider_id=v_sub.provider_id and status='published';
  update public.provider_verification_submissions set status='suspended',reviewed_by=v_actor,reviewed_at=now(),review_message=left(btrim(p_message),1000),updated_at=now() where id=p_submission_id;
 elsif p_decision='reinstate' then
  if v_provider.verification_status<>'suspended' then raise exception 'Only suspended providers can be reinstated.' using errcode='23514'; end if;
  if v_provider.verification_expires_at is not null and v_provider.verification_expires_at<=now() then raise exception 'Verification expired; request new evidence instead of reinstating.' using errcode='23514'; end if;
  v_status:='verified';update public.providers set status='verified',verification_status='verified',compliance_status='clear',verification_message=null,verified_at=coalesce(verified_at,now()),verification_reviewed_at=now(),verification_reviewed_by=v_actor,updated_at=now() where id=v_sub.provider_id;
  insert into public.provider_trust_public(provider_id,badge_status,verified_at,verified_until) values(v_sub.provider_id,'verified',coalesce(v_provider.verified_at,now()),v_provider.verification_expires_at) on conflict(provider_id) do update set badge_status='verified',verified_at=excluded.verified_at,verified_until=excluded.verified_until,updated_at=now();
 end if;
 insert into public.audit_events(actor_user_id,action,entity_type,entity_id,metadata) values(v_actor,'provider.verification.'||p_decision,'provider',v_sub.provider_id::text,jsonb_build_object('submission_id',p_submission_id,'message',p_message,'valid_days',p_valid_days));
 return v_status;
end; $$;
revoke all on function private.review_provider_verification(uuid,text,text,integer) from public,anon;
grant execute on function private.review_provider_verification(uuid,text,text,integer) to authenticated;
