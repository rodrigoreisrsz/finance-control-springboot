-- Integração com o bot do Telegram (FinanceControlBot).

-- Conversa do Telegram ligada a uma conta do site (uma para uma).
create table if not exists public.telegram_vinculos (
  user_id    bigint      primary key references public.usuarios (id) on delete cascade,
  chat_id    bigint      not null unique,
  created_at timestamptz not null default now()
);

-- Código de uso único gerado no site. Só o hash SHA-256 é guardado.
create table if not exists public.telegram_codigos (
  user_id     bigint      primary key references public.usuarios (id) on delete cascade,
  codigo_hash text        not null unique,
  expira_em   timestamptz not null
);

-- Identifica a mensagem de origem, para que uma reentrega do Telegram não duplique o registro.
alter table public.registros add column if not exists telegram_update_id bigint;
create unique index if not exists registros_telegram_update_unico on public.registros (telegram_update_id);

alter table public.telegram_vinculos enable row level security;
alter table public.telegram_codigos  enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on public.telegram_vinculos, public.telegram_codigos from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on public.telegram_vinculos, public.telegram_codigos from authenticated;
  end if;
end
$$;
