import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import type { Database } from './db/database.js'
import { hojeNoFuso } from './lib/dates.js'
import { createTokenService, requireAuth } from './middleware/auth.js'
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js'
import { cofresRouter } from './routes/cofres.js'
import { financeiroRouter } from './routes/financeiro.js'
import { registrosRouter } from './routes/registros.js'
import { telegramRouter } from './routes/telegram.js'
import { usuariosRouter } from './routes/usuarios.js'
import type { TelegramClient } from './telegram/client.js'

export interface AppOptions {
  db: Database
  jwtSecret: string
  jwtExpiresIn: string
  corsOrigins: string[]
  timeZone: string
  /** Permite fixar a data nos testes. */
  hoje?: () => string
  limitarTentativas?: boolean
  /** Ausente quando o bot não está configurado. */
  telegram?: Pick<TelegramClient, 'nomeDoBot'>
}

export function createApp(options: AppOptions) {
  const { db } = options
  const tokens = createTokenService(options.jwtSecret, options.jwtExpiresIn)
  const hoje = options.hoje ?? (() => hojeNoFuso(options.timeZone))
  const autenticado = requireAuth(tokens)

  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', 1)
  app.use(helmet())
  app.use(cors({
    origin: options.corsOrigins,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }))
  app.use(express.json({ limit: '100kb' }))

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' })
  })

  app.use('/user', usuariosRouter(db, tokens, { limitarTentativas: options.limitarTentativas ?? true }))
  app.use('/registros', autenticado, registrosRouter(db))
  app.use('/cofre', autenticado, cofresRouter(db, hoje))
  app.use('/telegram', autenticado, telegramRouter(db, options.telegram))
  app.use(['/saldo', '/dashboard', '/relatorios'], autenticado)
  app.use(financeiroRouter(db, hoje))

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
