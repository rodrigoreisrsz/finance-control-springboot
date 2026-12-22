import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'
import { createApp } from '../src/app.js'
import type { Database, Queryable } from '../src/db/database.js'

const MIGRATIONS = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../supabase/migrations',
)

/** Postgres real (WASM) com as mesmas migrations usadas no Supabase. */
export async function createTestDatabase(): Promise<Database> {
  const pg = new PGlite()
  for (const arquivo of (await readdir(MIGRATIONS)).filter((f) => f.endsWith('.sql')).sort()) {
    await pg.exec(await readFile(path.join(MIGRATIONS, arquivo), 'utf8'))
  }

  return {
    async query<T>(sql: string, params: unknown[] = []) {
      const result = await pg.query<T>(sql, params)
      return result.rows
    },
    async transaction<T>(fn: (tx: Queryable) => Promise<T>) {
      return pg.transaction(async (tx) =>
        fn({
          async query<R>(sql: string, params: unknown[] = []) {
            return (await tx.query<R>(sql, params)).rows
          },
        }),
      )
    },
    close: () => pg.close(),
  }
}

export function createTestApp(db: Database, hoje = '2026-12-21') {
  return createApp({
    db,
    jwtSecret: 'segredo-de-teste-com-pelo-menos-32-caracteres',
    jwtExpiresIn: '1h',
    corsOrigins: ['http://localhost:5173'],
    timeZone: 'America/Sao_Paulo',
    hoje: () => hoje,
    limitarTentativas: false,
    telegram: { nomeDoBot: async () => 'FinanceControlBot' },
  })
}
