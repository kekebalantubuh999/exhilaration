revoke create on schema public from public,anon,authenticated;
create table class_profile(class_name text primary key, school_name text, homeroom_teacher text, student_count int, academic_year text, instagram_class text, instagram_school text, instagram_teacher text, hero_image_url text, vision text, mission text, jargon text, about text);
create table organizations(order_index int primary key,display_name text,title_label text,slug text unique,photo_url text);
-- Stable roster IDs allow dues to exist before the first signup.
create table students(id uuid primary key default gen_random_uuid(),slug text unique not null,full_name text not null,photo_url text,nis text unique,origin text,active boolean default true,nickname text,bio text,hobby text,quote text,social text,is_public boolean default true);
create table profiles(id uuid primary key references auth.users, email text,student_id uuid unique references students,role text check(role in ('admin','finance','member','editor','observer')),created_at timestamptz default now());
create function register_account() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin insert into profiles(id,email) values(new.id,new.email);return new;end $$;
create trigger registration after insert on auth.users for each row execute function register_account();
create function has_role(who uuid, variadic allowed text[]) returns boolean stable language sql security definer set search_path=public,pg_temp as $$
 select exists(select from profiles where id=who and who=auth.uid() and role=any(allowed))
$$;
create function approved() returns boolean stable language sql security definer set search_path=public,pg_temp as $$
 select exists(select from profiles where id=auth.uid() and role is not null)
$$;
create table cash_settings(id int primary key default 1 check(id=1), daily_rate bigint not null default 1000 check(daily_rate>0 and daily_rate%1000=0),weekly_rate bigint not null default 5000 check(weekly_rate>0),school_days int[] not null default '{1,2,3,4,5}',period_unit text not null default 'daily' check(period_unit in ('daily','weekly','monthly','manual')), due_day int not null default 7 check(due_day between 0 and 365),public_summary boolean not null default false,require_proof boolean not null default false,dual_approval_threshold bigint not null default 0 check(dual_approval_threshold>=0));
insert into cash_settings default values;
create table academic_calendar(date date primary key,type text not null,is_effective boolean not null,title text not null);
create table cash_periods(id uuid primary key default gen_random_uuid(),label text not null unique check(trim(label)<>''),start_date date not null,end_date date not null,due_date date not null,period_type text not null check(period_type in ('daily','weekly','monthly','manual')),effective_days int not null default 0,daily_rate_snapshot bigint not null,amount_due bigint not null check(amount_due>=0 and amount_due%1000=0),closed_at timestamptz,closed_by uuid,closing_balance bigint,reason text,check(end_date-start_date between 0 and 366), exclude using gist(daterange(start_date,end_date,'[]') with &&));
create table cash_period_days(period_id uuid references cash_periods,date date,is_counted boolean not null,reason text,primary key(period_id,date));
create table cash_dues(id uuid primary key default gen_random_uuid(),period_id uuid not null references cash_periods,student_id uuid not null references students,amount_due bigint not null,amount_paid bigint not null default 0 check(amount_paid between 0 and amount_due),status text generated always as (case when amount_due=0 then 'Libur' when amount_paid=amount_due then 'Lunas' when amount_paid>0 then 'Sebagian' else 'Belum' end) stored,unique(period_id,student_id));
create index dues_owner on cash_dues(student_id);
create table cash_categories(name text primary key,kind text not null check(kind in ('income','expense')));
insert into cash_categories values ('Iuran Kas','income'),('Donasi','income'),('Sisa Dana Kegiatan','income'),('Kebersihan','expense'),('Konsumsi','expense'),('Alat Tulis','expense'),('Kegiatan Kelas','expense'),('Cetak & Fotokopi','expense'),('Lain-lain','expense');
create table cash_payments(id uuid primary key default gen_random_uuid(),due_id uuid not null references cash_dues,amount bigint not null check(amount>0),paid_at date not null,method text not null check(method in ('cash','transfer')),proof_path text,note text,recorded_by uuid default auth.uid() references profiles,created_at timestamptz default now(),deleted_at timestamptz,cancel_reason text);
create index payment_due on cash_payments(due_id);
create table cash_transactions(id uuid primary key default gen_random_uuid(),period_id uuid not null references cash_periods,date date not null,category text not null references cash_categories,description text not null,amount bigint not null check(amount>0),source_payment_id uuid unique references cash_payments,created_by uuid default auth.uid() references profiles,created_at timestamptz default now(),deleted_at timestamptz,cancel_reason text, pending boolean not null default false,verified_by uuid);
create index tx_period on cash_transactions(period_id);
create table activity_logs(id bigint generated always as identity primary key,actor_id uuid default auth.uid(),action text,entity text,old_value jsonb,new_value jsonb,created_at timestamptz default now());
create table requests(id uuid primary key,actor uuid default auth.uid());
create function audit_row() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin insert into activity_logs(action,entity,old_value,new_value) values(tg_op,tg_table_name,to_jsonb(old),to_jsonb(new));return null;end $$;
do $$ declare t text;begin
foreach t in array array['class_profile','organizations','students','profiles','cash_settings','academic_calendar','cash_periods','cash_period_days','cash_dues','cash_categories','cash_payments','cash_transactions','activity_logs','requests'] loop
execute format('alter table %I enable row level security',t);
execute format('revoke all on %I from anon,authenticated,public',t);
if t not in ('activity_logs','requests','students') then
 execute format('create trigger history after insert or update or delete on %I for each row execute function audit_row()',t);
end if;
end loop;end $$;
grant select on class_profile,organizations,academic_calendar to anon,authenticated;
create policy public_profile on class_profile for select using(true);
create policy public_staff on organizations for select using(true);
create policy public_calendar on academic_calendar for select using(true);
grant select on profiles,cash_settings,cash_categories,cash_periods,cash_period_days,cash_dues,cash_transactions,activity_logs to authenticated;
grant select(id,full_name,slug,photo_url,nickname,bio,hobby,quote,social,is_public) on students to authenticated;
grant select(id,due_id,amount,paid_at,method,note,recorded_by,deleted_at,created_at,cancel_reason) on cash_payments to authenticated;
create policy accounts on profiles for select using(id=(select auth.uid()) or has_role((select auth.uid()),'admin'));
create policy members on students for select using((select approved()) and (is_public or has_role((select auth.uid()),'finance','admin','observer') or id in(select student_id from profiles where id=auth.uid())));
create policy settings on cash_settings for select using((select approved()));
create policy categories on cash_categories for select using((select approved()));
create policy periods on cash_periods for select using((select approved()));
create policy days on cash_period_days for select using((select approved()));
create policy dues on cash_dues for select using(has_role((select auth.uid()),'admin','finance','observer') or ((select approved()) and student_id in(select student_id from profiles where id=auth.uid())));
create policy payments on cash_payments for select using(exists(select from cash_dues where id=due_id));
create policy ledger on cash_transactions for select using((select approved()) and deleted_at is null and not pending and source_payment_id is null or has_role((select auth.uid()),'finance','admin','observer'));
create policy logs on activity_logs for select using(has_role((select auth.uid()),'admin') or (has_role((select auth.uid()),'finance','observer') and entity not in ('profiles','cash_payments')));
-- Raw payment records never enter the shared ledger. Group by posting date and period.
create view v_ledger with(security_barrier=true) as
with entries as (
select t.date,t.period_id,t.category,c.kind,case when source_payment_id is null then description else 'Iuran kelas' end description,
case when source_payment_id is null then t.id end id,sum(amount) amount
from cash_transactions t join cash_categories c on c.name=t.category where deleted_at is null and not pending group by 1,2,3,4,5,6)
select *,sum(case when kind='income' then amount else -amount end) over(order by date,id nulls last,period_id) balance from entries where approved();
create view v_cash_balance as select coalesce(sum(amount) filter(where kind='income'),0) income,coalesce(sum(amount) filter(where kind='expense'),0) expense,coalesce(sum(case when kind='income' then amount else -amount end),0) balance from cash_transactions t join cash_categories c on c.name=t.category where deleted_at is null and not pending;
create view v_period_progress as select period_id,count(*) total,count(*) filter(where status='Lunas') paid,sum(amount_due) billed,sum(amount_paid) collected,sum(amount_due-amount_paid) arrears from cash_dues where approved() group by period_id;
create view v_student_arrears with(security_invoker=true) as select student_id,sum(amount_due) billed,sum(amount_paid) collected,sum(amount_due-amount_paid) arrears from cash_dues group by student_id;
create view v_period_calculation with(security_invoker=true) as select * from cash_period_days;
create view v_cash_public_summary with(security_barrier=true) as select b.*,p.label,(select count(*) from cash_dues where period_id=p.id and status='Lunas') paid,(select count(*) from cash_dues where period_id=p.id) total from v_cash_balance b left join lateral(select * from cash_periods where closed_at is null order by start_date desc limit 1)p on true where approved() or (select public_summary from cash_settings);
revoke all on v_cash_balance,v_ledger,v_period_progress,v_student_arrears,v_period_calculation,v_cash_public_summary from public,anon,authenticated;
grant select on v_cash_public_summary to anon,authenticated;
grant select on v_ledger,v_period_progress,v_student_arrears,v_period_calculation to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('cash-proofs','cash-proofs',false,5242880,array['image/jpeg','image/png','application/pdf']);
create policy proof_read on storage.objects for select to authenticated using(bucket_id='cash-proofs' and has_role((select auth.uid()),'finance','admin'));
create policy proof_upload on storage.objects for insert to authenticated with check(bucket_id='cash-proofs' and has_role((select auth.uid()),'finance','admin'));


