-- Banner 1:1 opcional para encontros/eventos (armazenado no bucket church-branding)
alter table public.events
  add column if not exists banner_url text;
