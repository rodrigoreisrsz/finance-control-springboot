import { readFileSync } from 'node:fs'
import pg from 'pg'
import type { Env } from '../config/env.js'

/**
 * Interface mínima de acesso ao banco. As consultas fazem cast explícito
 * (::text, ::int) para que o resultado seja o mesmo em qualquer driver:
 * valores monetários chegam como texto exato e datas como 'YYYY-MM-DD'.
 */
export interface Queryable {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>
}

export interface Database extends Queryable {
  transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T>
  close(): Promise<void>
}

export function createPgDatabase(
  env: Pick<Env, 'DATABASE_URL' | 'DATABASE_SSL' | 'DATABASE_CA_CERT'> & Partial<Pick<Env, 'DATABASE_POOL_MAX'>>,
): Database {
  const ssl = env.DATABASE_SSL === 'disable'
    ? false
    : env.DATABASE_CA_CERT
      ? { ca: readFileSync(env.DATABASE_CA_CERT, 'utf8'), rejectUnauthorized: true }
      : { rejectUnauthorized: false }

  const pool = new pg.Pool({
    connectionString: env.DATABASE_URL,
    ssl,
    max: env.DATABASE_POOL_MAX ?? 10,
    idleTimeoutMillis: 30_000,
  })

  return {
    async query<T>(sql: string, params: unknown[] = []) {
      const result = await pool.query(sql, params)
      return result.rows as T[]
    },
    async transaction<T>(fn: (tx: Queryable) => Promise<T>) {
      const client = await pool.connect()
      try {
        await client.query('begin')
        const tx: Queryable = {
          async query<R>(sql: string, params: unknown[] = []) {
            const result = await client.query(sql, params)
            return result.rows as R[]
          },
        }
        const value = await fn(tx)
        await client.query('commit')
        return value
      } catch (error) {
        await client.query('rollback').catch(() => undefined)
        throw error
      } finally {
        client.release()
      }
    },
    close: () => pool.end(),
  }
}
