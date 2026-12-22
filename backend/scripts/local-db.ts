/**
 * Postgres local para desenvolvimento, sem Docker e sem Supabase.
 * Usa o PGlite (Postgres compilado para WASM) exposto como servidor na porta
 * 54322. Os dados ficam em backend/.pglite-data e sobrevivem a reinícios.
 *
 *   npm run db:local     # deixe rodando em um terminal
 *   npm run db:migrate   # em outro terminal, cria as tabelas
 *   npm run dev
 *
 * No .env: DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres,
 * DATABASE_SSL=disable e DATABASE_POOL_MAX=1 (o servidor atende uma conexão por vez).
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'
import { PGLiteSocketServer } from '@electric-sql/pglite-socket'

const PORTA = Number(process.env.LOCAL_DB_PORT ?? 54322)
const pasta = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.pglite-data')

const db = await PGlite.create(pasta)
const server = new PGLiteSocketServer({ db, port: PORTA, host: '127.0.0.1', maxConnections: 1 })
await server.start()

console.log(`Postgres local (PGlite) em postgresql://postgres:postgres@127.0.0.1:${PORTA}/postgres`)
console.log(`Dados em ${pasta}. Ctrl+C para encerrar.`)

async function encerrar() {
  await server.stop()
  await db.close()
  process.exit(0)
}

process.on('SIGINT', () => void encerrar())
process.on('SIGTERM', () => void encerrar())
