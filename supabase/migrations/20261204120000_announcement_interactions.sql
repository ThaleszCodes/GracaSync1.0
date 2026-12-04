-- Announcement interactions: reactions, comments and a single-post public read.
-- Public sharing never exposes the rest of the church: the RPC returns one row.

-- Needed so the new tables can carry a composite tenant foreign key.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'announcements_church_id_key'
      and conrelid = 'public.announcements'::regclass
  ) then
    alter table public.announcements
      add constraint announcements_church_id_key unique (church_id, id);
  end if;
end $$;

create table public.announcement_reactions (
  announcement_id uuid not null,
  church_id uuid not null references public.churches(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('like', 'love', 'pray', 'clap', 'fire')),
  created_at timestamptz not null default now(),
  primary key (announcement_id, user_id),
  foreign key (church_id, announcement_id)
    references public.announcements(church_id, id) on delete cascade
);

create index announcement_reactions_church
  on public.announcement_reactions(church_id, announcement_id);

create table public.announcement_comments (
  id uuid primary key default gen_random_uuid(),
  announcement_id uuid not null,
  church_id uuid not null references public.churches(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  author_name text not null default '',
  body text not null check (length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  foreign key (church_id, announcement_id)
    references public.announcements(church_id, id) on delete cascade
);

create index announcement_comments_church
  on public.announcement_comments(church_id, announcement_id, created_at);

alter table public.announcement_reactions enable row level security;
alter table public.announcement_comments enable row level security;

revoke all on public.announcement_reactions, public.announcement_comments
  from anon, authenticated;
grant select, insert, update, delete on public.announcement_reactions to authenticated;
grant select, insert, delete on public.announcement_comments to authenticated;

create policy reaction_read on public.announcement_reactions
  for select to authenticated using (private.can_access(church_id));
create policy reaction_insert on public.announcement_reactions
  for insert to authenticated
  with check (user_id = (select auth.uid()) and private.can_access(church_id));
create policy reaction_update on public.announcement_reactions
  for update to authenticated
  using (user_id = (select auth.uid()) and private.can_access(church_id))
  with check (user_id = (select auth.uid()) and private.can_access(church_id));
create policy reaction_delete on public.announcement_reactions
  for delete to authenticated
  using (user_id = (select auth.uid()) and private.can_access(church_id));

create policy comment_read on public.announcement_comments
  for select to authenticated using (private.can_access(church_id));
create policy comment_insert on public.announcement_comments
  for insert to authenticated
  with check (user_id = (select auth.uid()) and private.can_access(church_id));
create policy comment_delete on public.announcement_comments
  for delete to authenticated
  using (
    (user_id = (select auth.uid()) and private.can_access(church_id))
    or private.can_access(church_id, array['admin', 'pastor', 'leader'])
  );

-- Public, read-only view of a single announcement. Security definer so it works
-- for anonymous visitors, with an empty search_path and fully qualified names.
create or replace function public.get_public_announcement(p_id uuid)
returns table (
  id uuid,
  title text,
  body text,
  images jsonb,
  author_name text,
  created_at timestamptz,
  ministry_name text,
  church_name text,
  church_city text,
  reaction_summary jsonb,
  comment_count integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    a.id,
    a.title,
    a.body,
    coalesce(a.images, '[]'::jsonb) as images,
    coalesce(nullif(a.author_name, ''), c.name) as author_name,
    a.created_at,
    m.name as ministry_name,
    c.name as church_name,
    c.city as church_city,
    coalesce((
      select jsonb_object_agg(x.kind, x.total)
      from (
        select r.kind, count(*)::int as total
        from public.announcement_reactions r
        where r.announcement_id = a.id
        group by r.kind
      ) x
    ), '{}'::jsonb) as reaction_summary,
    (
      select count(*)::int
      from public.announcement_comments cm
      where cm.announcement_id = a.id
    ) as comment_count
  from public.announcements a
  join public.churches c on c.id = a.church_id
  left join public.ministries m
    on m.id = a.ministry_id and m.church_id = a.church_id
  where a.id = p_id
$$;

revoke all on function public.get_public_announcement(uuid) from public;
grant execute on function public.get_public_announcement(uuid) to anon, authenticated;
