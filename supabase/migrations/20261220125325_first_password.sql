-- All existing roster accounts were provisioned with temporary credentials.
alter table public.profiles add column must_change_password boolean not null default true;

create or replace function class_internal.approved() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from public.profiles where id=auth.uid()
   and role is not null and not must_change_password)
$$;
create or replace function class_internal.has_role(who uuid,variadic allowed text[])
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.profiles where id=who and who=auth.uid()
   and role=any(allowed) and not must_change_password)
$$;

-- Only Auth can complete the gate. A new admin-issued password is temporary.
-- Auth may write app metadata and the password in separate statements of one
-- transaction. Remember a reset in either order, scoped to this user and tx.
create function class_internal.password_changed() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if (new.raw_app_meta_data->>'class_reset') is distinct from (old.raw_app_meta_data->>'class_reset') then
   perform set_config('kelas.reset_user',new.id::text,true);
   update public.profiles set must_change_password=true where id=new.id and not must_change_password;
 elsif new.encrypted_password is distinct from old.encrypted_password
   and nullif(new.encrypted_password,'') is not null
   and nullif(old.encrypted_password,'') is not null
   and current_setting('kelas.reset_user',true) is distinct from new.id::text then
   update public.profiles set must_change_password=false where id=new.id and must_change_password;
 end if;
 return new;
end $$;
revoke all on function class_internal.password_changed() from public,anon,authenticated;
create trigger class_password_changed after update of encrypted_password,raw_app_meta_data
 on auth.users for each row execute function class_internal.password_changed();

-- Only the user's own status is needed while credentials are temporary.
alter function public.class_state() set schema class_internal;
create function public.class_state() returns jsonb language plpgsql stable
security invoker set search_path='' as $$
begin
 if auth.uid() is null then return class_internal.class_state(); end if;
 if exists(select from public.profiles where id=auth.uid() and must_change_password) then
   return jsonb_build_object('me',jsonb_build_object('id',auth.uid(),'must_change_password',true));
 end if;
 return class_internal.class_state();
end $$;
grant execute on function public.class_state() to authenticated,anon;

-- A guest may still submit feedback. Signed-in accounts need full access.
create or replace function public.send_feedback(category text,recipient text,message text,anonymous boolean,website text)
returns void language plpgsql security invoker set search_path='' as $$
begin
 if auth.uid() is not null and not public.approved() then
   raise exception 'Selesaikan penggantian kata sandi dahulu';
 end if;
 perform class_internal.send_feedback(category,recipient,message,anonymous,website);
end $$;
create policy signed_in_posts on public.class_posts as restrictive for select to authenticated using ((select public.approved()));
create policy signed_in_calendar on public.academic_calendar as restrictive for select to authenticated using ((select public.approved()));
create policy signed_in_staff on public.organizations as restrictive for select to authenticated using ((select public.approved()));
create policy signed_in_class on public.class_profile as restrictive for select to authenticated using ((select public.approved()));


