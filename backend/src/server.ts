import { createApp } from './app.js'
import { loadEnv } from './config/env.js'
import { createPgDatabase } from './db/database.js'
import { hojeNoFuso } from './lib/dates.js'
import { createBot } from './telegram/bot.js'
import { createTelegramClient } from './telegram/client.js'
import { createTranscricao } from './telegram/transcricao.js'

const env = loadEnv()
const db = createPgDatabase(env)

const telegram = env.TELEGRAM_BOT_TOKEN ? createTelegramClient(env.TELEGRAM_BOT_TOKEN) : undefined

const app = createApp({
  db,
  jwtSecret: env.JWT_SECRET,
  jwtExpiresIn: env.JWT_EXPIRES_IN,
  corsOrigins: env.CORS_ALLOWED_ORIGINS,
  timeZone: env.APP_TIMEZONE,
  telegram,
})

const server = app.listen(env.PORT, () => {
  console.log(`API do FinanceControl ouvindo na porta ${env.PORT}`)
})

const pararBot = telegram && createBot({
  db,
  telegram,
  hoje: () => hojeNoFuso(env.APP_TIMEZONE),
  transcrever: env.TRANSCRICAO_API_KEY
    ? createTranscricao({ url: env.TRANSCRICAO_URL, apiKey: env.TRANSCRICAO_API_KEY, modelo: env.TRANSCRICAO_MODELO })
    : undefined,
}).iniciar()
console.log(telegram ? 'Bot do Telegram ativo.' : 'Bot do Telegram desativado: configure TELEGRAM_BOT_TOKEN.')

function encerrar() {
  const botParado = pararBot?.()
  server.close(() => {
    void Promise.resolve(botParado).then(() => db.close()).finally(() => process.exit(0))
  })
}

process.on('SIGTERM', encerrar)
process.on('SIGINT', encerrar)
