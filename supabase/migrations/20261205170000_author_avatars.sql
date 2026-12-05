-- Author avatars for posts and comments.
-- Profiles are only readable by managers, so the feed keeps a denormalized
-- copy of the author photo. Triggers keep it in sync with profile changes.
alter table public.announcements
  add column if not exists author_avatar_url text not null default '';

alter table public.announcement_comments
  add column if not exists author_avatar_url text not null default '';

update public.announcements a
set author_avatar_url = coalesce(p.avatar_url, '')
from public.profiles p
where p.id = a.created_by
  and a.author_avatar_url = '';

update public.announcement_comments c
set author_avatar_url = coalesce(p.avatar_url, '')
from public.profiles p
where p.id = c.user_id
  and c.author_avatar_url = '';

-- Never trust the client: fill the avatar from the author profile on insert.
create or replace function private.fill_author_avatar() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'announcements' then
    new.author_avatar_url := coalesce(
      (select avatar_url from public.profiles where id = new.created_by), '');
  else
    new.author_avatar_url := coalesce(
      (select avatar_url from public.profiles where id = new.user_id), '');
  end if;
  return new;
end$$;

drop trigger if exists fill_author_avatar on public.announcements;
create trigger fill_author_avatar
  before insert on public.announcements
  for each row execute function private.fill_author_avatar();

drop trigger if exists fill_author_avatar on public.announcement_comments;
create trigger fill_author_avatar
  before insert on public.announcement_comments
  for each row execute function private.fill_author_avatar();

-- Keep old posts and comments in sync when someone changes their photo.
create or replace function private.sync_author_avatar() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.avatar_url is distinct from old.avatar_url then
    update public.announcements
      set author_avatar_url = new.avatar_url
      where created_by = new.id;
    update public.announcement_comments
      set author_avatar_url = new.avatar_url
      where user_id = new.id;
  end if;
  return new;
end$$;

drop trigger if exists sync_author_avatar on public.profiles;
create trigger sync_author_avatar
  after update of avatar_url on public.profiles
  for each row execute function private.sync_author_avatar();
