/**
 * Liga ou desliga o webhook do bot. Lê TELEGRAM_BOT_TOKEN e TELEGRAM_WEBHOOK_SECRET.
 *   npm run telegram:webhook -- https://meu-site.vercel.app   liga
 *   npm run telegram:webhook -- desligar                      volta ao long polling
 */
import { loadEnv } from '../src/config/env.js'

const env = loadEnv()
const alvo = process.argv[2]
if (!env.TELEGRAM_BOT_TOKEN) throw new Error('Configure TELEGRAM_BOT_TOKEN.')
if (!alvo) throw new Error('Informe a URL do site ou "desligar".')

let metodo = 'deleteWebhook'
let corpo: object = {}
if (alvo !== 'desligar') {
  if (!env.TELEGRAM_WEBHOOK_SECRET) throw new Error('Configure TELEGRAM_WEBHOOK_SECRET.')
  metodo = 'setWebhook'
  corpo = {
    url: new URL('/api/telegram/webhook', alvo).href,
    secret_token: env.TELEGRAM_WEBHOOK_SECRET,
    allowed_updates: ['message', 'callback_query'],
    // Uma por vez, para manter a ordem das mensagens.
    max_connections: 1,
  }
}

const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${metodo}`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(corpo),
  signal: AbortSignal.timeout(15_000),
})
const json = await res.json() as { ok: boolean; description?: string }
console.log(json.description)
if (!json.ok) process.exitCode = 1
