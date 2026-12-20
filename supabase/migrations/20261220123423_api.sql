-- Keep elevated implementations out of PostgREST's exposed schema. Only the
-- narrow invoker signatures below are available via RPC. Policies retain OIDs.
alter function approved() set schema class_internal;
alter function has_role(uuid,text[]) set schema class_internal;
alter function school_week() set schema class_internal;
alter function staff_names() set schema class_internal;
alter function payment_proofs() set schema class_internal;
alter function send_feedback(text,text,text,boolean,text) set schema class_internal;
alter function cash_action(text,jsonb,uuid) set schema class_internal;
create function approved() returns boolean stable language sql security invoker set search_path='' as $$select class_internal.approved()$$;
create function has_role(who uuid,variadic allowed text[]) returns boolean stable language sql security invoker set search_path='' as $$select class_internal.has_role(who,variadic allowed)$$;
create function school_week() returns int[] stable language sql security invoker set search_path='' as $$select class_internal.school_week()$$;
create function staff_names() returns table(id uuid,name text) stable language sql security invoker set search_path='' as $$select * from class_internal.staff_names()$$;
create function payment_proofs() returns table(id uuid,proof_path text) stable language sql security invoker set search_path='' as $$select * from class_internal.payment_proofs()$$;
create function send_feedback(category text,recipient text,message text,anonymous boolean,website text) returns void language sql security invoker set search_path='' as $$select class_internal.send_feedback(category,recipient,message,anonymous,website)$$;
create function cash_action(op text,x jsonb,request_id uuid) returns void language sql security invoker set search_path='' as $$select class_internal.cash_action(op,x,request_id)$$;
revoke execute on function cash_action,staff_names,payment_proofs from public,anon;
grant execute on function cash_action,staff_names,payment_proofs to authenticated;
grant execute on function approved,has_role,school_week,send_feedback to authenticated,anon;
-- Allow guest feedback only through the rate-limited entry point.
revoke all on all functions in schema class_internal from public;
grant execute on function class_internal.approved,class_internal.has_role,class_internal.school_week,class_internal.send_feedback to anon,authenticated;
grant execute on function class_internal.cash_action,class_internal.staff_names,class_internal.payment_proofs to authenticated;

