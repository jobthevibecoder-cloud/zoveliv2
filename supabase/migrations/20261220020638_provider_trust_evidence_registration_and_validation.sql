-- Upload metadata is registered only after the object exists in the private bucket.
create or replace function private.register_provider_verification_document(
 p_provider_id uuid,p_storage_path text,p_filename text,p_mime_type text,p_size bigint,p_document_type text,
 p_issuer text,p_reference_last4 text,p_issued_on date,p_expires_on date)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_actor uuid:=(select auth.uid());v_id uuid;
begin
 if v_actor is null or not private.can_manage_provider(p_provider_id) then raise exception 'Provider owner access required.' using errcode='42501'; end if;
 if p_storage_path !~ ('^'||p_provider_id::text||'/'||v_actor::text||'/[^/]+$') then raise exception 'Invalid evidence storage path.' using errcode='22023'; end if;
 if not exists(select 1 from storage.objects o where o.bucket_id='provider-verification' and o.name=p_storage_path) then raise exception 'Evidence upload not found.' using errcode='P0002'; end if;
 if p_mime_type not in ('application/pdf','image/jpeg','image/png','image/webp') or p_size<1 or p_size>10485760 then raise exception 'Unsupported document format or size.' using errcode='22023'; end if;
 insert into public.provider_verification_documents(submission_id,provider_id,uploaded_by,document_type,storage_path,original_filename,mime_type,file_size_bytes,issuing_authority,document_reference_last4,issued_on,expires_on)
 values(null,p_provider_id,v_actor,p_document_type,p_storage_path,left(p_filename,180),p_mime_type,p_size,nullif(left(btrim(coalesce(p_issuer,'')),160),''),nullif(left(regexp_replace(coalesce(p_reference_last4,''),'[^0-9A-Za-z]','','g'),4),''),p_issued_on,p_expires_on)
 returning id into v_id;
 insert into public.audit_events(actor_user_id,action,entity_type,entity_id,metadata) values(v_actor,'provider.verification.document_uploaded','verification_document',v_id::text,jsonb_build_object('provider_id',p_provider_id,'document_type',p_document_type));
 return v_id;
end; $$;
revoke all on function private.register_provider_verification_document(uuid,text,text,text,bigint,text,text,text,date,date) from public,anon,authenticated;
create or replace function public.register_provider_verification_document(p_provider_id uuid,p_storage_path text,p_filename text,p_mime_type text,p_size bigint,p_document_type text,p_issuer text default null,p_reference_last4 text default null,p_issued_on date default null,p_expires_on date default null)
returns uuid language sql security invoker set search_path=''
as $$ select private.register_provider_verification_document(p_provider_id,p_storage_path,p_filename,p_mime_type,p_size,p_document_type,p_issuer,p_reference_last4,p_issued_on,p_expires_on); $$;
revoke all on function public.register_provider_verification_document(uuid,text,text,text,bigint,text,text,text,date,date) from public,anon;
grant execute on function public.register_provider_verification_document(uuid,text,text,text,bigint,text,text,text,date,date) to authenticated;
