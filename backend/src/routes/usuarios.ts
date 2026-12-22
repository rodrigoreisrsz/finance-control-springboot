import bcrypt from 'bcryptjs'
import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import type { Database } from '../db/database.js'
import { conflito, naoAutorizado, naoEncontrado } from '../lib/errors.js'
import { textoObrigatorio, validar } from '../lib/validation.js'
import { requireAuth, usuarioAtual, type TokenService } from '../middleware/auth.js'

const email = z
  .string({ error: 'Informe um e-mail válido.' })
  .trim()
  .toLowerCase()
  .max(254, 'Informe um e-mail válido.')
  .pipe(z.email('Informe um e-mail válido.'))

const cadastroSchema = z.object({
  name: textoObrigatorio('o nome', 100),
  email,
  password: z
    .string({ error: 'Informe uma senha.' })
    .min(6, 'A senha deve ter pelo menos 6 caracteres.')
    // bcrypt considera apenas os primeiros 72 bytes.
    .refine((senha) => Buffer.byteLength(senha) <= 72, 'A senha deve ter no máximo 72 bytes.'),
})

const loginSchema = z.object({
  email,
  password: z.string({ error: 'Informe a senha.' }).min(1, 'Informe a senha.'),
})

// Hash de comparação para não revelar, pelo tempo de resposta, se o e-mail existe.
const HASH_FICTICIO = bcrypt.hashSync('senha-que-nao-existe', 10)

export function usuariosRouter(db: Database, tokens: TokenService, opcoes: { limitarTentativas: boolean }) {
  const router = Router()
  const limitador = opcoes.limitarTentativas
    ? rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false,
        message: { error: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.' } })
    : (_req: unknown, _res: unknown, next: () => void) => next()

  router.post('/', limitador, async (req, res) => {
    const dados = validar(cadastroSchema, req.body)
    const hash = await bcrypt.hash(dados.password, 10)

    const [usuario] = await db.query<{ id: number; name: string }>(
      `insert into usuarios (name, email, password_hash) values ($1, $2, $3)
       on conflict ((lower(email))) do nothing
       returning id::int as id, name`,
      [dados.name, dados.email, hash],
    )
    if (!usuario) throw conflito('Já existe uma conta com este e-mail.')

    res.status(201).json({ id: usuario.id, name: usuario.name, jwt: tokens.gerar(usuario.id) })
  })

  router.post('/login', limitador, async (req, res) => {
    const dados = validar(loginSchema, req.body)
    const [usuario] = await db.query<{ id: number; name: string; password_hash: string }>(
      'select id::int as id, name, password_hash from usuarios where lower(email) = $1',
      [dados.email],
    )
    const senhaConfere = await bcrypt.compare(dados.password, usuario?.password_hash ?? HASH_FICTICIO)
    if (!usuario || !senhaConfere) throw naoAutorizado('E-mail ou senha inválidos.')

    res.json({ id: usuario.id, name: usuario.name, jwt: tokens.gerar(usuario.id) })
  })

  router.get('/me', requireAuth(tokens), async (req, res) => {
    const [usuario] = await db.query<{ id: number; name: string; email: string }>(
      'select id::int as id, name, email from usuarios where id = $1',
      [usuarioAtual(req)],
    )
    if (!usuario) throw naoEncontrado('Usuário não encontrado.')
    res.json(usuario)
  })

  return router
}
