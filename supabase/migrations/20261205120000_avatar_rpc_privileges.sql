-- Fix: public.set_avatar was SECURITY INVOKER while EXECUTE on the private
-- implementation had been revoked from authenticated users. The inner call
-- therefore failed with "permission denied for function set_avatar".
-- The exposed RPC is now SECURITY DEFINER and holds the validation itself.
create or replace function public.set_avatar(url text) returns void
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

revoke all on function public.set_avatar(text) from public, anon;
grant execute on function public.set_avatar(text) to authenticated;

drop function if exists private.set_avatar(text);
