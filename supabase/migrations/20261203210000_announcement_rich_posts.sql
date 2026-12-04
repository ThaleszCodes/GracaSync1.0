-- Rich announcement posts: images, author snapshot and ministry collab.
alter table public.announcements
  add column if not exists created_by uuid references public.profiles(id) default auth.uid(),
  add column if not exists author_name text not null default '',
  add column if not exists ministry_id uuid,
  add column if not exists images jsonb not null default '[]'::jsonb;

-- At most 6 images per post; each entry is validated by the client and the
-- public URL is built from the stored path, so shape matters less than count.
alter table public.announcements
  add constraint announcement_images_shape
  check (jsonb_typeof(images) = 'array' and jsonb_array_length(images) <= 6);

alter table public.announcements
  add constraint announcement_ministry
  foreign key (church_id, ministry_id) references public.ministries(church_id, id);

-- Announcement photos live under {church_id}/announcements/ in the public
-- church-branding bucket. Managers who can post (leader included) may upload
-- and remove them; existing branding policies keep covering the other folders.
create policy church_announcement_insert on storage.objects for insert to authenticated
with check(
  bucket_id = 'church-branding'
  and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
  and (storage.foldername(name))[2] = 'announcements'
  and private.can_access(((storage.foldername(name))[1])::uuid, array['admin', 'pastor', 'leader'])
);
create policy church_announcement_delete on storage.objects for delete to authenticated
using(
  bucket_id = 'church-branding'
  and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
  and (storage.foldername(name))[2] = 'announcements'
  and private.can_access(((storage.foldername(name))[1])::uuid, array['admin', 'pastor', 'leader'])
);
