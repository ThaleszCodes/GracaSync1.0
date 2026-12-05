-- Profile avatar URL (stored as WebP in church-branding/avatars/{user_id}/).
alter table public.profiles
  add column if not exists avatar_url text not null default ''
  check (
    avatar_url = ''
    or avatar_url like 'https://oywdpselqqzvfqmwnfxv.supabase.co/storage/v1/object/public/church-branding/%'
  );

create or replace function private.set_avatar(url text) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  clean text := coalesce(trim(url), '');
  prefix text := 'https://oywdpselqqzvfqmwnfxv.supabase.co/storage/v1/object/public/church-branding/';
begin
  if auth.uid() is null then
    raise exception 'Entre na sua conta.';
  end if;
  if clean <> '' and (
    left(clean, length(prefix)) <> prefix
    or position('/avatars/' || auth.uid()::text || '/' in clean) = 0
  ) then
    raise exception 'Endereço da foto inválido.';
  end if;
  update public.profiles
    set avatar_url = clean
    where id = auth.uid();
end$$;

create or replace function public.set_avatar(url text) returns void
language sql
security invoker
set search_path = ''
as $$select private.set_avatar(url)$$;

revoke all on function private.set_avatar(text) from public, anon, authenticated;
revoke all on function public.set_avatar(text) from public, anon;
grant execute on function public.set_avatar(text) to authenticated;

-- Users can upload, replace and delete only their own WebP avatar under avatars/{user_id}/.
create policy profile_avatar_insert on storage.objects for insert to authenticated
with check (
  bucket_id = 'church-branding'
  and (storage.foldername(name))[1] = 'avatars'
  and (storage.foldername(name))[2] = (select auth.uid())::text
  and lower(storage.extension(name)) = 'webp'
);

create policy profile_avatar_update on storage.objects for update to authenticated
using (
  bucket_id = 'church-branding'
  and (storage.foldername(name))[1] = 'avatars'
  and (storage.foldername(name))[2] = (select auth.uid())::text
)
with check (
  bucket_id = 'church-branding'
  and (storage.foldername(name))[1] = 'avatars'
  and (storage.foldername(name))[2] = (select auth.uid())::text
  and lower(storage.extension(name)) = 'webp'
);

create policy profile_avatar_delete on storage.objects for delete to authenticated
using (
  bucket_id = 'church-branding'
  and (storage.foldername(name))[1] = 'avatars'
  and (storage.foldername(name))[2] = (select auth.uid())::text
);
