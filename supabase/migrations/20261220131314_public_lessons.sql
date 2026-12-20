-- Anonymous visitors can read lesson details only, without author or attachment metadata.
create view class_internal.public_lessons with (security_barrier=true) as
select weekday,starts,ends,title,subject,body from public.class_posts
where section='jadwal' and (select auth.uid()) is null;

create view public.v_public_lessons with (security_invoker=true) as
select weekday,starts,ends,title,subject,body from class_internal.public_lessons;

revoke all on class_internal.public_lessons,public.v_public_lessons from public,anon,authenticated;
grant select on class_internal.public_lessons,public.v_public_lessons to anon;
