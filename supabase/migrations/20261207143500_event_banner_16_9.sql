-- Banner 16:9 opcional para encontros/eventos (armazenado no bucket church-branding)
alter table public.events
  add column if not exists banner_16_9_url text;
