import { loadEnv } from './config/env.js'
import { montar } from './montar.js'

const env = loadEnv()
const { app, bot, db } = montar(env)

const server = app.listen(env.PORT, () => {
  console.log(`API do FinanceControl ouvindo na porta ${env.PORT}`)
})

const pararBot = bot?.iniciar()
console.log(bot ? 'Bot do Telegram ativo.' : 'Bot do Telegram desativado: configure TELEGRAM_BOT_TOKEN.')

function encerrar() {
  const botParado = pararBot?.()
  server.close(() => {
    void Promise.resolve(botParado).then(() => db.close()).finally(() => process.exit(0))
  })
}

process.on('SIGTERM', encerrar)
process.on('SIGINT', encerrar)
