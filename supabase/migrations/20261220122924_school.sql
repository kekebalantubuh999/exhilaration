-- Shared content metadata with separate completion and feedback records.
create table class_posts(
 id uuid primary key default gen_random_uuid(),section text not null check(section in ('jadwal','piket','tugas','materi','galeri','pengumuman')),
 title text not null check(length(trim(title)) between 1 and 180),subject text,body text,weekday int check(weekday between 1 and 6),starts time,ends time,deadline timestamptz,asset text,video text,bytes int,author uuid default auth.uid() references profiles,author_name text,
 pinned boolean default false,is_public boolean default false,created_at timestamptz default now(),
 check(ends>starts),check(section not in ('jadwal','piket') or weekday is not null),check(section<>'jadwal' or (starts is not null and ends is not null))
);
create index class_posts_section on class_posts(section,created_at);
create table assignment_completions(post_id uuid references class_posts on delete cascade,student uuid default auth.uid() references profiles,primary key(post_id,student));
create table feedback(id uuid primary key default gen_random_uuid(),category text not null,recipient text not null,message text not null check(length(trim(message)) between 1 and 2000),sender text,status text default 'Baru' check(status in ('Baru','Dibaca','Ditindaklanjuti')),created_at timestamptz default now());
create table feedback_limits(fingerprint text,created_at timestamptz default now());
create index feedback_rate on feedback_limits(fingerprint,created_at);
alter table class_posts enable row level security;
alter table assignment_completions enable row level security;
alter table feedback enable row level security;
alter table feedback_limits enable row level security;
revoke all on feedback_limits,feedback,assignment_completions,class_posts from public,anon,authenticated;
grant select on class_posts to anon,authenticated;
grant insert,update,delete on class_posts to authenticated;
grant select,insert,delete on assignment_completions to authenticated;
grant select,delete,update(status) on feedback to authenticated;
create policy read_content on class_posts for select using(approved() or (section in ('galeri','pengumuman') and is_public and (section='galeri' or deadline is null or deadline>now())));
create policy edit_content on class_posts for all to authenticated using(has_role(auth.uid(),'admin','editor','finance')) with check(has_role(auth.uid(),'admin','editor','finance'));
create function stamp_content() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 new.author:=auth.uid();
 select full_name into new.author_name from students where id=(select student_id from profiles where id=auth.uid());
 if new.section='jadwal' then
 perform pg_advisory_xact_lock(101,new.weekday);
 if exists(select from class_posts where section='jadwal' and weekday=new.weekday and id<>new.id and starts<new.ends and ends>new.starts) then raise exception 'Jam pelajaran bertumpang tindih';end if;
 end if;
 return new;
end $$;
revoke execute on function stamp_content from public,anon,authenticated;
create trigger stamp before insert or update on class_posts for each row execute function stamp_content();
create policy own_tasks on assignment_completions for all to authenticated using(student=(select auth.uid()) and has_role(auth.uid(),'member','admin','editor','finance')) with check(student=(select auth.uid()) and has_role(auth.uid(),'member','admin','editor','finance'));
create policy inbox on feedback for all to authenticated using(has_role(auth.uid(),'admin'));
create function send_feedback(category text,recipient text,message text,anonymous boolean,website text) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare fingerprint_key text; sender_name text;
begin
 if coalesce(website,'')<>'' then return;end if;
 if has_role(auth.uid(),'observer') then raise exception 'Akses baca saja';end if;
 fingerprint_key:=md5(coalesce(auth.uid()::text,split_part(current_setting('request.headers',true)::json->>'x-forwarded-for',',',1),'guest'));
 perform pg_advisory_xact_lock(hashtext(fingerprint_key));
 delete from feedback_limits where created_at<now()-interval '1 hour';
 if (select count(*) from feedback_limits where fingerprint=fingerprint_key)>=5 then raise exception 'Maksimal 5 pesan per jam';end if;
 if not anonymous then select full_name into sender_name from students where id=(select student_id from profiles where id=auth.uid());end if;
 insert into feedback_limits(fingerprint) values(fingerprint_key);
 insert into feedback(category,recipient,message,sender) values(category,recipient,message,sender_name);
end $$;
grant execute on function send_feedback to anon,authenticated;
grant update(vision,mission,jargon,about) on class_profile to authenticated;
create policy class_edit on class_profile for update using(has_role(auth.uid(),'admin'));
grant update(photo_url) on students,organizations to authenticated;
create policy manage_pictures on students for update using(has_role(auth.uid(),'admin') or (id in(select student_id from profiles where id=auth.uid()) and has_role(auth.uid(),'member','editor','finance')));
create policy org_pictures on organizations for update using(has_role(auth.uid(),'admin'));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
('materials','materials',false,26214400,array['application/pdf','image/jpeg','image/png','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.presentationml.presentation','application/zip']),
('gallery','gallery',false,26214400,array['image/jpeg','image/png','image/webp','video/mp4']),
('avatars','avatars',true,1048576,array['image/jpeg','image/webp']),
('class-assets','class-assets',true,5242880,array['image/jpeg','image/webp','image/png']);
create policy class_file_upload on storage.objects for insert to authenticated with check(
 (bucket_id in ('materials','gallery') and has_role(auth.uid(),'admin','finance','editor')) or
 (bucket_id='avatars' and has_role(auth.uid(),'member','editor','finance','admin') and split_part(name,'/',1)=auth.uid()::text) or
 (bucket_id='class-assets' and has_role(auth.uid(),'admin')));
create policy class_download on storage.objects for select using(
 (bucket_id='materials' and approved()) or
 (bucket_id='gallery' and exists(select from class_posts where section in ('galeri','pengumuman') and asset=storage.objects.name)));

