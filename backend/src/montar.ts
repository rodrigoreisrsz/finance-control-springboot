import { createApp } from './app.js'
import type { Env } from './config/env.js'
import { createPgDatabase } from './db/database.js'
import { hojeNoFuso } from './lib/dates.js'
import { createBot } from './telegram/bot.js'
import { createTelegramClient } from './telegram/client.js'
import { createTranscricao } from './telegram/transcricao.js'

/** Liga banco, bot e API a partir das variáveis de ambiente. */
export function montar(env: Env) {
  const db = createPgDatabase(env)
  const telegram = env.TELEGRAM_BOT_TOKEN ? createTelegramClient(env.TELEGRAM_BOT_TOKEN) : undefined
  const bot = telegram && createBot({
    db,
    telegram,
    hoje: () => hojeNoFuso(env.APP_TIMEZONE),
    transcrever: env.TRANSCRICAO_API_KEY
      ? createTranscricao({ url: env.TRANSCRICAO_URL, apiKey: env.TRANSCRICAO_API_KEY, modelo: env.TRANSCRICAO_MODELO })
      : undefined,
  })
  const app = createApp({
    db,
    jwtSecret: env.JWT_SECRET,
    jwtExpiresIn: env.JWT_EXPIRES_IN,
    corsOrigins: env.CORS_ALLOWED_ORIGINS,
    timeZone: env.APP_TIMEZONE,
    telegram,
    webhook: bot && env.TELEGRAM_WEBHOOK_SECRET
      ? { segredo: env.TELEGRAM_WEBHOOK_SECRET, processar: bot.processar }
      : undefined,
  })
  return { app, bot, db }
}
