-- Explicit invoker boundary for the API. The underlying summary views only
-- return authorized aggregates or group dues by date, never student names.
create schema if not exists class_internal;
revoke all on schema class_internal from public;
grant usage on schema class_internal to anon,authenticated;
alter view v_cash_public_summary set schema class_internal;
alter view v_ledger set schema class_internal;
alter view v_period_progress set schema class_internal;
alter view v_cash_balance set schema class_internal;
create view v_cash_public_summary with(security_invoker=true) as select * from class_internal.v_cash_public_summary;
create view v_ledger with(security_invoker=true) as select * from class_internal.v_ledger;
create view v_period_progress with(security_invoker=true) as select * from class_internal.v_period_progress;
create view v_cash_balance with(security_invoker=true) as select balance,income,expense from v_cash_public_summary;
revoke all on v_cash_balance,v_ledger,v_period_progress,v_cash_public_summary from public,anon,authenticated;
grant select on v_cash_public_summary to anon,authenticated;
grant select on v_ledger,v_cash_balance,v_period_progress to authenticated;
alter table cash_transactions add column proof_path text;
revoke select on cash_transactions from authenticated;
grant select(id,period_id,date,category,description,amount,source_payment_id,created_by,created_at,deleted_at,cancel_reason,pending,verified_by) on cash_transactions to authenticated;
create or replace function payment_proofs() returns table(id uuid,proof_path text) language sql security definer stable set search_path=public,pg_temp as $$
select id,proof_path from cash_payments where proof_path is not null and has_role(auth.uid(),'finance','admin')
union all select id,proof_path from cash_transactions where proof_path is not null and has_role(auth.uid(),'finance','admin')
$$;
create index pay_actor on cash_payments(recorded_by);
create index tx_actor on cash_transactions(created_by);
create index log_time on activity_logs(created_at desc);
create index post_author on class_posts(author);
create index completion_student on assignment_completions(student);
create index tx_category on cash_transactions(category);
create index tx_date on cash_transactions(date) where deleted_at is null;
create index post_asset on class_posts(asset) where asset is not null;
-- Restrict the public identity to official assets and uploaded public avatars.
alter table students add constraint avatar_source check(photo_url is null or photo_url like '/images/%' or photo_url like 'https://%.supabase.co/storage/v1/object/public/avatars/%');
create policy account_request_owner on requests for select to authenticated using(actor=auth.uid());
-- No client grants on requests, roster_invites, or feedback_limits.
create policy no_invites on roster_invites for all to authenticated using(false);
create policy no_fingerprints on feedback_limits for all to authenticated using(false);

create or replace function cash_action(op text, x jsonb, request_id uuid) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare s cash_settings; p cash_periods; d cash_dues; item jsonb; a bigint; why text=nullif(trim(x->>'reason'),''); admin boolean; days int;
begin
 select * into s from cash_settings where id=1 for update;
 admin:=has_role(auth.uid(),'admin');
 if not approved() then raise exception 'Akses ditolak';end if;
 insert into requests(id) values(request_id) on conflict do nothing;
 if not found then return; end if;
 if op='profile' then
 update students set nickname=x->>'nickname',bio=x->>'bio',hobby=x->>'hobby',quote=x->>'quote',social=x->>'social',is_public=x->>'is_public'='on' where id=(select student_id from profiles where id=auth.uid() and role<>'observer');
 return;
 end if;
 if not has_role(auth.uid(),'admin','finance') then raise exception 'Akses ditolak';end if;
 if op='approve' and admin then
 update profiles set role=nullif(x->>'role',''),student_id=nullif(x->>'student_id','')::uuid where id=(x->>'id')::uuid and id<>auth.uid();
 elsif op='settings' then
 update cash_settings set daily_rate=(x->>'daily_rate')::bigint,weekly_rate=(x->>'weekly_rate')::bigint,period_unit=x->>'period_unit',due_day=(x->>'due_day')::int,school_days=case when x->>'saturday'='on' then array[1,2,3,4,5,6] else array[1,2,3,4,5] end,require_proof=coalesce(x->>'require_proof'='on',false),public_summary=case when admin then coalesce(x->>'public_summary'='on',false) else s.public_summary end,dual_approval_threshold=(x->>'dual_approval_threshold')::bigint;
 elsif op='calendar' and admin then
 for item in select value from jsonb_array_elements(x->'days') loop
 insert into academic_calendar values((item->>'date')::date,item->>'type',(item->>'is_effective')::boolean,item->>'title') on conflict(date) do update set type=excluded.type,title=excluded.title,is_effective=excluded.is_effective;
 end loop;
 elsif op='category' then insert into cash_categories values(trim(x->>'name'),x->>'kind');
 else
 if op='period' then
 insert into cash_periods(label,start_date,end_date,due_date,period_type,daily_rate_snapshot,amount_due)
 values(x->>'label',(x->>'start_date')::date,(x->>'end_date')::date,(x->>'due_date')::date,x->>'period_type',s.daily_rate,case when x->>'period_type'='manual' then (x->>'amount')::bigint else 0 end) returning * into p;
 else select * into strict p from cash_periods where id=(x->>'period_id')::uuid for update;
 end if;
 if op='reopen' and admin and why is not null then
 update cash_periods set closed_at=null,closed_by=null,reason=why where id=p.id;
 elsif p.closed_at is not null then raise exception 'Periode sudah ditutup';
 elsif op in ('period','recalculate') then
 if op='recalculate' and (p.period_type='manual' or exists(select from cash_dues d1 join cash_payments cp on cp.due_id=d1.id where d1.period_id=p.id)) then raise exception 'Periode manual atau sudah memiliki pembayaran';end if;
 delete from cash_period_days where period_id=p.id;
 insert into cash_period_days
 select p.id,dt,extract(isodow from dt)::int=any(s.school_days) and coalesce(c.is_effective,true),
 case when not extract(isodow from dt)::int=any(s.school_days) then 'Akhir pekan' else coalesce(c.title,'Hari sekolah') end
 from (select p.start_date+i dt from generate_series(0,p.end_date-p.start_date)i) dates left join academic_calendar c on c.date=dt;
 select count(*) into days from cash_period_days where period_id=p.id and is_counted;
 update cash_periods set effective_days=days,daily_rate_snapshot=s.daily_rate,amount_due=case when period_type='manual' then amount_due else days*s.daily_rate end where id=p.id returning * into p;
 if op='period' then insert into cash_dues(period_id,student_id,amount_due) select p.id,id,p.amount_due from students where active;
 else update cash_dues set amount_due=p.amount_due where period_id=p.id;end if;
 elsif op='pay' then
 if x->>'method'='transfer' and s.require_proof and nullif(x->>'proof_path','') is null then raise exception 'Bukti wajib';end if;
 if x->>'proof_path' is not null and not exists(select from storage.objects where bucket_id='cash-proofs' and name=x->>'proof_path') then raise exception 'Bukti tidak ditemukan'; end if;
 for item in select value from jsonb_array_elements(x->'payments') loop
 select * into strict d from cash_dues where id=(item->>'id')::uuid and period_id=p.id for update;
 a:=(item->>'amount')::bigint;
 if a>d.amount_due-d.amount_paid then raise exception 'Nominal melebihi sisa';end if;
 insert into cash_payments(due_id,amount,paid_at,method,proof_path,note) values(d.id,a,(x->>'date')::date,x->>'method',x->>'proof_path',x->>'note');
 end loop;
 elsif op='transaction' and x->>'category'<>'Iuran Kas' then
 a:=(x->>'amount')::bigint;
 insert into cash_transactions(period_id,date,category,description,amount,proof_path,pending) values(p.id,(x->>'date')::date,x->>'category',x->>'description',a,x->>'proof_path',s.dual_approval_threshold>0 and a>s.dual_approval_threshold);
 elsif op='verify' then
 update cash_transactions set pending=false,verified_by=auth.uid() where id=(x->>'id')::uuid and period_id=p.id and pending and created_by<>auth.uid() and deleted_at is null;
 if not found then raise exception 'Perlu verifikasi petugas lain';end if;
 elsif op='cancel' and why is not null then
 update cash_payments set deleted_at=now(),cancel_reason=why where id=(x->>'id')::uuid and due_id in(select id from cash_dues where period_id=p.id) and deleted_at is null;
 if not found then update cash_transactions set deleted_at=now(),cancel_reason=why where id=(x->>'id')::uuid and period_id=p.id and source_payment_id is null and deleted_at is null;
 if not found then raise exception 'Catatan tidak tersedia';end if;end if;
 elsif op='close' and why is not null then
 if exists(select from cash_transactions where period_id=p.id and pending and deleted_at is null) then raise exception 'Masih ada transaksi menunggu verifikasi';end if;
 update cash_periods set closed_at=now(),closed_by=auth.uid(),reason=why,closing_balance=(select coalesce(sum(case when kind='income' then amount else -amount end),0) from cash_transactions join cash_categories on category=name where deleted_at is null and not pending and date<=p.end_date) where id=p.id;
 else raise exception 'Aksi ditolak atau alasan kosong';end if;
 end if;
end $$;
create or replace function school_week() returns int[] language sql stable security definer set search_path=public,pg_temp as $$select school_days from cash_settings$$;
-- Run as caller so RLS also protects nested reads. Return money as decimal strings.
create or replace function class_state() returns jsonb language plpgsql stable security invoker set search_path=public,pg_temp as $$
declare result jsonb; me profiles;
begin
 result:=jsonb_strip_nulls(jsonb_build_object(
 'profile',(select to_jsonb(c) from class_profile c limit 1),
 'staff',(select jsonb_agg(o order by order_index) from organizations o),
 'days',(select jsonb_agg(c order by date) from academic_calendar c),
 'school',school_week(),
 'summary',(select to_jsonb(s) from (select income::text,expense::text,balance::text,label,paid,total from v_cash_public_summary)s)
 ));
 if auth.uid() is null then return result;end if;
 select * into me from profiles where id=auth.uid();
 result:=result||jsonb_build_object('me',to_jsonb(me));
 if not approved() then return result;end if;
 result:=result||jsonb_strip_nulls(jsonb_build_object(
 'students',(select jsonb_agg(s order by full_name) from (select id,full_name,slug,photo_url,nickname,hobby,bio,quote,social,is_public from students)s),
 'settings',(select to_jsonb(s) from (select daily_rate::text,weekly_rate::text,period_unit,school_days,due_day,require_proof,public_summary,dual_approval_threshold::text from cash_settings)s),
 'periods',(select jsonb_agg(p order by start_date desc) from (select id,label,start_date,end_date,due_date,period_type,effective_days,daily_rate_snapshot::text,amount_due::text,closed_at,closing_balance::text from cash_periods)p),
 'progress',(select jsonb_agg(p) from (select period_id,total,paid,billed::text,collected::text,arrears::text from v_period_progress)p),
 'dues',(select jsonb_agg(d) from (select id,student_id,period_id,amount_due::text,amount_paid::text,status from cash_dues)d),
 'entries',(select jsonb_agg(t order by date desc,id desc nulls first,period_id desc) from (select v.id,v.date,v.period_id,v.kind,v.description,v.category,v.amount::text,v.balance::text,r.created_by from v_ledger v left join cash_transactions r on r.id=v.id)t),
 'payments',(select jsonb_agg(p order by paid_at desc) from (select id,due_id,amount::text,paid_at,recorded_by,method,note from cash_payments where deleted_at is null)p),
 'categories',(select jsonb_agg(c) from cash_categories c),
 'names',(select jsonb_agg(n) from staff_names() n),
 'proofs',(select jsonb_agg(p) from payment_proofs() p),
 'pending',(select jsonb_agg(t) from (select id,description,amount::text,period_id,created_by from cash_transactions where pending and deleted_at is null)t),
 'profiles',(select jsonb_agg(p) from profiles p where me.role='admin')
 ));
 return result;
end $$;

grant execute on function class_state(),approved(),school_week(),has_role(uuid,text[]) to anon,authenticated;
grant execute on function staff_names(),payment_proofs() to authenticated;
revoke execute on function register_account(),post_payment(),audit_row(),check_entry(),staff_names(),payment_proofs() from public,anon;
revoke execute on function register_account(),post_payment(),audit_row(),check_entry() from authenticated;

