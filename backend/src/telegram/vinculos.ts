import { createHash, randomBytes } from 'node:crypto'
import type { Database, Queryable } from '../db/database.js'

const hash = (codigo: string) => createHash('sha256').update(codigo).digest('hex')

/** Gera um código de uso único, válido por 10 minutos. Um novo código invalida o anterior. */
export async function criarCodigo(db: Queryable, userId: number): Promise<string> {
  const codigo = randomBytes(24).toString('base64url')
  await db.query(
    `insert into telegram_codigos (user_id, codigo_hash, expira_em) values ($1, $2, now() + interval '10 minutes')
     on conflict (user_id) do update set codigo_hash = excluded.codigo_hash, expira_em = excluded.expira_em`,
    [userId, hash(codigo)],
  )
  return codigo
}

/** Consome o código e liga a conversa à conta. Substitui vínculos anteriores de ambos. */
export async function vincular(db: Database, codigo: string, chatId: number): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [linha] = await tx.query<{ user_id: number }>(
      'delete from telegram_codigos where codigo_hash = $1 and expira_em > now() returning user_id::int as user_id',
      [hash(codigo)],
    )
    if (!linha) return false
    await tx.query('delete from telegram_vinculos where user_id = $1 or chat_id = $2', [linha.user_id, chatId])
    await tx.query('insert into telegram_vinculos (user_id, chat_id) values ($1, $2)', [linha.user_id, chatId])
    return true
  })
}

export async function usuarioDoChat(db: Queryable, chatId: number): Promise<number | null> {
  const [linha] = await db.query<{ user_id: number }>(
    'select user_id::int as user_id from telegram_vinculos where chat_id = $1', [chatId])
  return linha?.user_id ?? null
}

export async function estaVinculado(db: Queryable, userId: number): Promise<boolean> {
  return (await db.query('select 1 from telegram_vinculos where user_id = $1', [userId])).length > 0
}

export async function desvincular(db: Queryable, userId: number): Promise<void> {
  await db.query('delete from telegram_vinculos where user_id = $1', [userId])
  await db.query('delete from telegram_codigos where user_id = $1', [userId])
}
