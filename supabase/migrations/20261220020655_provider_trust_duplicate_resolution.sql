create or replace function private.resolve_provider_duplicate_flag(p_flag_id uuid,p_status text,p_note text)
returns void language plpgsql security definer set search_path=''
as $$
declare v_actor uuid:=(select auth.uid());
begin
 if v_actor is null or not private.is_admin() then raise exception 'Administrator access required.' using errcode='42501'; end if;
 if p_status not in ('dismissed','confirmed') then raise exception 'Invalid duplicate review decision.' using errcode='22023'; end if;
 update public.provider_duplicate_flags set status=p_status,resolution_note=left(btrim(coalesce(p_note,'')),1000),resolved_by=v_actor,resolved_at=now() where id=p_flag_id;
 if not found then raise exception 'Duplicate flag not found.' using errcode='P0002'; end if;
 insert into public.audit_events(actor_user_id,action,entity_type,entity_id,metadata)
 values(v_actor,'provider.duplicate_flag.'||p_status,'provider_duplicate_flag',p_flag_id::text,jsonb_build_object('note',p_note));
end; $$;
revoke all on function private.resolve_provider_duplicate_flag(uuid,text,text) from public,anon,authenticated;
create or replace function public.resolve_provider_duplicate_flag(p_flag_id uuid,p_status text,p_note text default null)
returns void language sql security invoker set search_path=''
as $$ select private.resolve_provider_duplicate_flag(p_flag_id,p_status,p_note); $$;
revoke all on function public.resolve_provider_duplicate_flag(uuid,text,text) from public,anon;
grant execute on function public.resolve_provider_duplicate_flag(uuid,text,text) to authenticated;
