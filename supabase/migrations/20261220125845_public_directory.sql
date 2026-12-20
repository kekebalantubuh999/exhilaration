-- Keep guest access separate from the authenticated student and post policies.
-- Explicit columns prevent private fields from being exposed by future changes.
create view class_internal.public_members with (security_barrier=true) as
select slug,full_name,photo_url from public.students
where active and is_public and (select auth.uid()) is null;
create view class_internal.public_pickets with (security_barrier=true) as
select weekday,title,subject,body from public.class_posts
where section='piket' and (select auth.uid()) is null;

create view public.v_public_members with (security_invoker=true) as
select slug,full_name,photo_url from class_internal.public_members;
create view public.v_public_pickets with (security_invoker=true) as
select weekday,title,subject,body from class_internal.public_pickets;

revoke all on class_internal.public_members,class_internal.public_pickets,
 public.v_public_members,public.v_public_pickets from public,anon,authenticated;
grant select on class_internal.public_members,class_internal.public_pickets,
 public.v_public_members,public.v_public_pickets to anon;
