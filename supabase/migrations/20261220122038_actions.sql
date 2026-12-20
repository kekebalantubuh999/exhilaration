create function check_entry() returns trigger language plpgsql set search_path=public,pg_temp as $$
begin
 if exists(select from cash_periods where id=new.period_id and closed_at is not null) or exists(select from cash_periods where new.date between start_date and end_date and closed_at is not null) then raise exception 'Periode sudah ditutup';end if;
 return new;
end $$;
create trigger guard_entry before insert or update on cash_transactions for each row execute function check_entry();
create function post_payment() returns trigger language plpgsql set search_path=public,pg_temp as $$
declare pid uuid;
begin
 update cash_dues set amount_paid=amount_paid+case when tg_op='INSERT' then new.amount else -old.amount end where id=new.due_id returning period_id into pid;
 if tg_op='INSERT' then
 insert into cash_transactions(period_id,date,category,description,amount,source_payment_id) values(pid,new.paid_at,'Iuran Kas','Iuran kelas',new.amount,new.id);
 elsif old.deleted_at is null and new.deleted_at is not null and length(trim(new.cancel_reason))>0 then
 update cash_transactions set deleted_at=new.deleted_at,cancel_reason=new.cancel_reason where source_payment_id=new.id;
 else raise exception 'Pembayaran hanya dapat dibatalkan dengan alasan';end if;
 return new;
end $$;
create trigger post_payment after insert or update on cash_payments for each row execute function post_payment();

-- Serialize the small class ledger, including closing and permission changes.
create function cash_action(op text, x jsonb, request_id uuid) returns void language plpgsql security definer set search_path=public,pg_temp as $$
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
 insert into cash_transactions(period_id,date,category,description,amount,pending) values(p.id,(x->>'date')::date,x->>'category',x->>'description',a,s.dual_approval_threshold>0 and a>s.dual_approval_threshold);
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
revoke execute on function cash_action from public,anon;
grant execute on function cash_action to authenticated;

create function payment_proofs() returns table(id uuid,proof_path text) language sql security definer stable set search_path=public,pg_temp as $$
select id,proof_path from cash_payments where proof_path is not null and has_role(auth.uid(),'finance','admin')
$$;
create function staff_names() returns table(id uuid,name text) language sql security definer stable set search_path=public,pg_temp as $$
select p.id,coalesce(s.full_name,p.role) from profiles p left join students s on s.id=p.student_id where approved() and p.role in ('admin','finance')
$$;

