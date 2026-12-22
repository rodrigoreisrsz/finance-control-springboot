import { Router } from 'express'
import type { Database } from '../db/database.js'
import { HttpError } from '../lib/errors.js'
import { usuarioAtual } from '../middleware/auth.js'
import type { TelegramClient } from '../telegram/client.js'
import { criarCodigo, desvincular, estaVinculado } from '../telegram/vinculos.js'

/** Conexão entre a conta do site e a conversa com o bot. */
export function telegramRouter(db: Database, telegram?: Pick<TelegramClient, 'nomeDoBot'>) {
  const router = Router()

  router.get('/', async (req, res) => {
    res.json({ disponivel: Boolean(telegram), vinculado: await estaVinculado(db, usuarioAtual(req)) })
  })

  router.post('/vinculo', async (req, res) => {
    if (!telegram) throw new HttpError(503, 'O bot do Telegram não está configurado no servidor.')
    const nome = await telegram.nomeDoBot().catch((error: unknown) => {
      console.error(error)
      throw new HttpError(502, 'Não foi possível falar com o Telegram. Tente novamente.')
    })
    const codigo = await criarCodigo(db, usuarioAtual(req))
    res.status(201).json({ url: `https://t.me/${nome}?start=${codigo}` })
  })

  router.delete('/vinculo', async (req, res) => {
    await desvincular(db, usuarioAtual(req))
    res.status(204).end()
  })

  return router
}
