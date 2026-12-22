import request from 'supertest'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { createApp } from '../src/app.js'
import type { Database } from '../src/db/database.js'
import { createTestDatabase } from './helpers.js'

const segredo = 'segredo-do-webhook'
const processar = vi.fn(async () => undefined)
const update = { update_id: 1, message: { message_id: 1, chat: { id: 1, type: 'private' }, text: 'oi' } }
let db: Database

const novoApp = (webhook?: { segredo: string; processar: typeof processar }) => createApp({
  db, jwtSecret: 'x'.repeat(32), jwtExpiresIn: '1h', corsOrigins: ['http://localhost:5173'],
  timeZone: 'America/Sao_Paulo', webhook,
})

beforeAll(async () => { db = await createTestDatabase() })
afterAll(() => db.close())
beforeEach(() => vi.clearAllMocks())

it('processa a mensagem com o segredo correto', async () => {
  await request(novoApp({ segredo, processar })).post('/telegram/webhook')
    .set('X-Telegram-Bot-Api-Secret-Token', segredo).send(update).expect(200)
  expect(processar).toHaveBeenCalledExactlyOnceWith(update)
})

it('recusa segredo ausente ou errado', async () => {
  const app = novoApp({ segredo, processar })
  await request(app).post('/telegram/webhook').send(update).expect(401)
  await request(app).post('/telegram/webhook')
    .set('X-Telegram-Bot-Api-Secret-Token', 'errado').send(update).expect(401)
  expect(processar).not.toHaveBeenCalled()
})

it('não existe sem segredo configurado', async () => {
  await request(novoApp()).post('/telegram/webhook').send(update).expect(401)
  expect(processar).not.toHaveBeenCalled()
})
