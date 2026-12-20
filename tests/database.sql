-- Disposable local database only. Mock Supabase platform objects.
create role service_role;create role anon;
create role authenticated;
create schema auth;
create schema storage;
create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb,raw_app_meta_data jsonb,encrypted_password text default 'temporary');
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
grant usage on schema auth to authenticated,anon;
create table storage.buckets(id text,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(name text,bucket_id text);
alter table storage.objects enable row level security;

