create function school_week() returns int[] language sql stable security definer set search_path=public,pg_temp as $$select school_days from cash_settings$$;
-- Run as caller so RLS also protects nested reads. Return money as decimal strings.
create function class_state() returns jsonb language plpgsql stable security invoker set search_path=public,pg_temp as $$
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
 'entries',(select jsonb_agg(t order by date desc,id desc nulls first,period_id desc) from (select id,date,period_id,kind,description,category,amount::text,balance::text from v_ledger)t),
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
