-- Metas e progresso criados pelo bot do Telegram.
-- Identifica a mensagem de origem, para que uma reentrega não duplique a meta nem o progresso.
alter table public.cofres  add column if not exists telegram_update_id bigint;
alter table public.aportes add column if not exists telegram_update_id bigint;

create unique index if not exists cofres_telegram_update_unico  on public.cofres (telegram_update_id);
create unique index if not exists aportes_telegram_update_unico on public.aportes (telegram_update_id);
