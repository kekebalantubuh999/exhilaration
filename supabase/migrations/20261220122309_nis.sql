-- Only a trusted Auth Admin API call supplies app_metadata. Block public signup.
create or replace function register_account() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare s students; r text;
begin
 select * into strict s from students where nis=split_part(new.email,'@',1) and active;
 if new.email<>s.nis||'@nis.exhilaration.invalid' or new.raw_app_meta_data->>'roster_id' is distinct from s.id::text then raise exception 'Pendaftaran melalui admin kelas';end if;
 r:=case when s.slug='fachri-fadillah' then 'admin' when s.slug in ('niswah-nafisah-almaziyyah','nazwa-oktaviani') then 'finance' when exists(select from organizations where slug=s.slug) then 'editor' else 'member' end;
 insert into profiles(id,email,student_id,role) values(new.id,new.email,s.id,r);
 return new;
end $$;
create function protect_admin() returns trigger language plpgsql set search_path=public,pg_temp as $$
begin
 if tg_op='UPDATE' and old.student_id is distinct from new.student_id then raise exception 'Identitas NIS tidak dapat dipindahkan';end if;
 if (new.role='admin' and not exists(select from students where id=new.student_id and slug='fachri-fadillah')) or (tg_op='UPDATE' and old.role='admin' and new.role is distinct from 'admin') then raise exception 'Hanya Fachri Fadillah yang dapat menjadi admin';end if;
 return new;
end $$;
create trigger protect_admin before insert or update on profiles for each row execute function protect_admin();
revoke execute on function protect_admin() from public,anon,authenticated;
grant select(id,nis,full_name,slug,active) on students to service_role;
grant select on profiles to service_role;

