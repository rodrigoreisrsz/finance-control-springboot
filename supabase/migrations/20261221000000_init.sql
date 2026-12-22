-- Schema inicial do FinanceControl no Supabase (Postgres).
--
-- O backend Node acessa o banco diretamente pela connection string do projeto
-- (role "postgres"). As tabelas ficam com RLS ativado e sem policies, e os
-- privilégios dos roles "anon" e "authenticated" são revogados: assim a API
-- REST automática do Supabase (PostgREST) não expõe nenhum dado financeiro,
-- mesmo para quem tiver a anon key.

create table if not exists public.usuarios (
  id            bigint generated always as identity primary key,
  name          text        not null check (char_length(btrim(name)) between 1 and 100),
  email         text        not null check (char_length(email) <= 254),
  password_hash text        not null,
  created_at    timestamptz not null default now()
);

create unique index if not exists usuarios_email_unico on public.usuarios (lower(email));

do $$
begin
  if not exists (select 1 from pg_type where typname = 'tipo_registro') then
    create type public.tipo_registro as enum ('GANHO', 'GASTO');
  end if;
end
$$;

create table if not exists public.registros (
  id            bigint generated always as identity primary key,
  user_id       bigint               not null references public.usuarios (id) on delete cascade,
  nome          text                 not null check (char_length(btrim(nome)) between 1 and 100),
  valor         numeric(14, 2)       not null check (valor > 0),
  descricao     text                 not null default '' check (char_length(descricao) <= 300),
  data          date                 not null,
  tipo_registro public.tipo_registro not null,
  created_at    timestamptz          not null default now()
);

create index if not exists registros_user_data_idx on public.registros (user_id, data desc, id desc);

create table if not exists public.cofres (
  id         bigint generated always as identity primary key,
  user_id    bigint         not null references public.usuarios (id) on delete cascade,
  nome       text           not null check (char_length(btrim(nome)) between 1 and 80),
  meta       numeric(14, 2) not null check (meta > 0),
  created_at timestamptz    not null default now()
);

create index if not exists cofres_user_idx on public.cofres (user_id, id);

create table if not exists public.aportes (
  id         bigint generated always as identity primary key,
  cofre_id   bigint         not null references public.cofres (id) on delete cascade,
  valor      numeric(14, 2) not null check (valor > 0),
  data       date           not null,
  created_at timestamptz    not null default now()
);

create index if not exists aportes_cofre_data_idx on public.aportes (cofre_id, data desc, id desc);

alter table public.usuarios  enable row level security;
alter table public.registros enable row level security;
alter table public.cofres    enable row level security;
alter table public.aportes   enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on public.usuarios, public.registros, public.cofres, public.aportes from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on public.usuarios, public.registros, public.cofres, public.aportes from authenticated;
  end if;
end
$$;
