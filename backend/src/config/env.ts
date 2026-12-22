import 'dotenv/config'
import { z } from 'zod'

// Uma variável presente mas vazia no .env equivale a não configurada.
const opcional = z.string().trim().optional().transform((valor) => valor || undefined)

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(8080),
  DATABASE_URL: z.string().min(1, 'Configure DATABASE_URL com a connection string do Supabase.'),
  DATABASE_SSL: z.enum(['require', 'disable']).default('require'),
  // Caminho para o certificado CA do Supabase (Database Settings > SSL Configuration).
  // Quando informado, o certificado do servidor é verificado.
  DATABASE_CA_CERT: z.string().optional(),
  // Conexões simultâneas com o banco. O banco local de desenvolvimento (npm run db:local) exige 1.
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(50).default(10),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET deve ter pelo menos 32 caracteres.'),
  JWT_EXPIRES_IN: z.string().regex(/^\d+[smhd]$/, 'Use um valor como 2h, 30m ou 7d.').default('2h'),
  CORS_ALLOWED_ORIGINS: z
    .string()
    .min(1, 'Configure ao menos uma origem em CORS_ALLOWED_ORIGINS.')
    .transform((value) => value.split(',').map((origin) => origin.trim()).filter(Boolean))
    .refine((origins) => origins.length > 0 && origins.every((origin) => {
      if (origin === '*') return false
      try {
        const url = new URL(origin)
        return (url.protocol === 'http:' || url.protocol === 'https:') && url.origin === origin
      } catch {
        return false
      }
    }), 'CORS_ALLOWED_ORIGINS deve conter origens http(s) válidas, sem caminho e sem "*".'),
  APP_TIMEZONE: z
    .string()
    .default('America/Sao_Paulo')
    .refine((tz) => {
      try {
        new Intl.DateTimeFormat('en-CA', { timeZone: tz })
        return true
      } catch {
        return false
      }
    }, 'APP_TIMEZONE inválido.'),
  // Token do @BotFather. Sem ele, a API sobe normalmente, mas sem o bot.
  TELEGRAM_BOT_TOKEN: opcional,
  // Autentica as chamadas do webhook. Só é usado na Vercel; localmente o bot usa long polling.
  TELEGRAM_WEBHOOK_SECRET: opcional.refine((v) => !v || /^[\w-]{32,256}$/.test(v),
    'Use de 32 a 256 letras, números, _ ou -.'),
  // Transcrição de áudio. Sem a chave, o bot aceita somente texto.
  TRANSCRICAO_API_KEY: opcional,
  TRANSCRICAO_URL: z.url().default('https://api.groq.com/openai/v1'),
  TRANSCRICAO_MODELO: z.string().min(1).default('whisper-large-v3-turbo'),
})

export type Env = z.infer<typeof schema>

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = schema.safeParse(source)
  if (!parsed.success) {
    const detalhes = parsed.error.issues.map((issue) => `- ${issue.path.join('.')}: ${issue.message}`).join('\n')
    throw new Error(`Configuração inválida:\n${detalhes}`)
  }
  return parsed.data
}
