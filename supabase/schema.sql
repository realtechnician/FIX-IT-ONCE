create table public.fix_it_once_fixes (
 owner_id uuid not null references auth.users(id) on delete cascade,
 id text not null,
 problem text not null check(length(trim(problem)) between 1 and 250),
 solution text not null check(length(trim(solution))>0),
 phrases text not null default '',
 folder text not null default 'Unfiled',
 photo_path text,
 updated bigint not null,
 revision integer not null default 1,
 mutation_id uuid,
 primary key(owner_id,id),
 constraint own_photo check(photo_path is null or photo_path like owner_id::text || '/%')
);
alter table public.fix_it_once_fixes enable row level security;
revoke all on public.fix_it_once_fixes from anon;
grant select,insert,update,delete on public.fix_it_once_fixes to authenticated;
create policy own_fixes on public.fix_it_once_fixes for all to authenticated using ((select auth.uid())=owner_id) with check ((select auth.uid())=owner_id);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values ('fix-it-once-photos','fix-it-once-photos',false,10485760,array['image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif','image/avif']);
create policy own_fix_photos on storage.objects for all to authenticated using(bucket_id='fix-it-once-photos' and (storage.foldername(name))[1]=(select auth.uid())::text) with check(bucket_id='fix-it-once-photos' and (storage.foldername(name))[1]=(select auth.uid())::text);
