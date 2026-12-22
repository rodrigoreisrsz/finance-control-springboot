/**
 * Aplica as migrations de ../supabase/migrations no banco de DATABASE_URL.
 * Alternativa ao `supabase db push` para quem não usa a CLI do Supabase.
 * Cada arquivo é aplicado uma única vez (controle em public.schema_migrations).
 */
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadEnv } from '../src/config/env.js'
import { createPgDatabase } from '../src/db/database.js'

const env = loadEnv({ ...process.env, JWT_SECRET: process.env.JWT_SECRET || 'x'.repeat(32) })
const db = createPgDatabase(env)
const pasta = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../supabase/migrations')

try {
  await db.query(`create table if not exists public.schema_migrations (
    nome text primary key, aplicada_em timestamptz not null default now())`)
  await db.query('alter table public.schema_migrations enable row level security')

  const aplicadas = new Set((await db.query<{ nome: string }>('select nome from public.schema_migrations')).map((r) => r.nome))
  const arquivos = (await readdir(pasta)).filter((f) => f.endsWith('.sql')).sort()

  for (const arquivo of arquivos) {
    if (aplicadas.has(arquivo)) continue
    const sql = await readFile(path.join(pasta, arquivo), 'utf8')
    await db.transaction(async (tx) => {
      await tx.query(sql)
      await tx.query('insert into public.schema_migrations (nome) values ($1)', [arquivo])
    })
    console.log(`Aplicada: ${arquivo}`)
  }
  console.log('Banco atualizado.')
} finally {
  await db.close()
}
