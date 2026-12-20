create table roster_invites(student_id uuid primary key references students,token uuid unique not null,created_at timestamptz not null default now());
alter table roster_invites enable row level security;
revoke all on roster_invites from public,anon,authenticated;
grant select,insert,update on roster_invites to service_role;
create or replace function register_account() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare s students; r text;
begin
 select * into strict s from students where new.email=nis||'@nis.exhilaration.invalid' and active;
 delete from roster_invites where student_id=s.id and token::text=new.raw_user_meta_data->>'invite' and created_at>now()-interval '90 seconds';
 if not found then raise exception 'Pendaftaran melalui admin kelas';end if;
 r:=case when s.slug='fachri-fadillah' then 'admin' when s.slug in ('niswah-nafisah-almaziyyah','nazwa-oktaviani') then 'finance' when exists(select from organizations where slug=s.slug) then 'editor' else 'member' end;
 insert into profiles(id,email,student_id,role) values(new.id,new.email,s.id,r);
 return new;
end $$;
