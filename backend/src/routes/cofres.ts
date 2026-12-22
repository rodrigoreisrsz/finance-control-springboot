import { Router } from 'express'
import { z } from 'zod'
import type { Database, Queryable } from '../db/database.js'
import { progressoCofre, resumoCofres } from '../domain/calculos.js'
import { naoEncontrado } from '../lib/errors.js'
import { centavosDoBanco, centavosParaBanco, emReais } from '../lib/money.js'
import { dataIso, idParam, textoObrigatorio, validar, valorPositivo, valorPositivoOpcional } from '../lib/validation.js'
import { usuarioAtual } from '../middleware/auth.js'

const cofreSchema = z.object({
  nome: textoObrigatorio('o nome da meta', 80),
  meta: valorPositivo('um valor para a meta'),
})

export const criarCofreSchema = cofreSchema.extend({ deposito: valorPositivoOpcional('um depósito inicial') })

export const aporteSchema = z.object({
  cofreId: idParam,
  valor: valorPositivo('um valor de aporte'),
  data: dataIso('Informe uma data válida para o aporte.').optional(),
})

interface CofreRow {
  id: number
  nome: string
  meta: string
  valor_atual: string
}

interface AporteRow {
  id: number
  cofre_id: number
  cofre_nome: string
  valor: string
  data: string
}

function cofreParaJson(row: CofreRow) {
  const progresso = progressoCofre(centavosDoBanco(row.valor_atual), centavosDoBanco(row.meta))
  return {
    id: row.id,
    nome: row.nome,
    meta: emReais(progresso.meta),
    valorAtual: emReais(progresso.valorAtual),
    restante: emReais(progresso.restante),
    percentual: progresso.percentual,
    metaAlcancada: progresso.metaAlcancada,
  }
}

function aporteParaJson(row: AporteRow) {
  return {
    id: row.id,
    cofreId: row.cofre_id,
    cofreNome: row.cofre_nome,
    valor: emReais(centavosDoBanco(row.valor)),
    data: row.data,
  }
}

const SELECT_COFRES = `
  select c.id::int as id, c.nome, c.meta::text as meta,
         coalesce((select sum(a.valor) from aportes a where a.cofre_id = c.id), 0)::text as valor_atual
  from cofres c
  where c.user_id = $1`

export async function listarCofresDoUsuario(db: Queryable, userId: number) {
  const rows = await db.query<CofreRow>(`${SELECT_COFRES} order by c.id`, [userId])
  return rows.map(cofreParaJson)
}

export async function calcularResumoCofres(db: Queryable, userId: number) {
  const rows = await db.query<CofreRow>(SELECT_COFRES, [userId])
  const resumo = resumoCofres(rows.map((r) => ({ valorAtual: centavosDoBanco(r.valor_atual), meta: centavosDoBanco(r.meta) })))
  return {
    quantidade: resumo.quantidade,
    totalGuardado: emReais(resumo.totalGuardado),
    totalMeta: emReais(resumo.totalMeta),
    progressoGeral: resumo.progressoGeral,
  }
}

async function buscarCofre(db: Queryable, id: number, userId: number) {
  const [row] = await db.query<CofreRow>(`${SELECT_COFRES} and c.id = $2`, [userId, id])
  if (!row) throw naoEncontrado('Meta não encontrada.')
  return cofreParaJson(row)
}

async function listarAportes(db: Queryable, userId: number, cofreId?: number) {
  const rows = await db.query<AporteRow>(
    `select a.id::int as id, a.cofre_id::int as cofre_id, c.nome as cofre_nome,
            a.valor::text as valor, a.data::text as data
     from aportes a join cofres c on c.id = a.cofre_id
     where c.user_id = $1 and ($2::bigint is null or c.id = $2::bigint)
     order by a.data desc, a.id desc`,
    [userId, cofreId ?? null],
  )
  return rows.map(aporteParaJson)
}

/** Devolve undefined quando a mensagem do Telegram já tinha criado uma meta. */
export async function inserirCofre(
  db: Database,
  userId: number,
  dados: z.output<typeof criarCofreSchema>,
  hoje: string,
  telegramUpdateId: number | null = null,
) {
  return db.transaction(async (tx) => {
    const [criado] = await tx.query<{ id: number }>(
      `insert into cofres (user_id, nome, meta, telegram_update_id) values ($1, $2, $3::numeric, $4)
       on conflict (telegram_update_id) do nothing
       returning id::int as id`,
      [userId, dados.nome, centavosParaBanco(dados.meta), telegramUpdateId],
    )
    if (!criado) return undefined
    // O depósito inicial vira o primeiro aporte da meta.
    if (dados.deposito !== undefined) {
      await tx.query('insert into aportes (cofre_id, valor, data) values ($1, $2::numeric, $3::date)', [
        criado.id,
        centavosParaBanco(dados.deposito),
        hoje,
      ])
    }
    return buscarCofre(tx, criado.id, userId)
  })
}

/** Devolve undefined quando a mensagem do Telegram já tinha gerado um aporte. */
export async function inserirAporte(
  db: Database,
  userId: number,
  dados: z.output<typeof aporteSchema>,
  hoje: string,
  telegramUpdateId: number | null = null,
) {
  return db.transaction(async (tx) => {
    const [criado] = await tx.query<{ id: number }>(
      `insert into aportes (cofre_id, valor, data, telegram_update_id)
       select c.id, $3::numeric, $4::date, $5::bigint from cofres c where c.id = $1 and c.user_id = $2
       on conflict (telegram_update_id) do nothing
       returning id::int as id`,
      [dados.cofreId, userId, centavosParaBanco(dados.valor), dados.data ?? hoje, telegramUpdateId],
    )
    const cofre = await buscarCofre(tx, dados.cofreId, userId)
    return criado && { aporteId: criado.id, cofre }
  })
}

export async function excluirAporte(db: Queryable, userId: number, id: number): Promise<boolean> {
  const removidos = await db.query(
    `delete from aportes a using cofres c
     where a.id = $1 and a.cofre_id = c.id and c.user_id = $2
     returning a.id`,
    [id, userId],
  )
  return removidos.length > 0
}

/** Exclui a meta só enquanto ela não tem aportes, para que "Desfazer" nunca apague progresso. */
export async function excluirCofreVazio(db: Queryable, userId: number, id: number): Promise<boolean> {
  const removidos = await db.query(
    `delete from cofres c
     where c.id = $1 and c.user_id = $2 and not exists (select 1 from aportes a where a.cofre_id = c.id)
     returning c.id`,
    [id, userId],
  )
  return removidos.length > 0
}

export function cofresRouter(db: Database, hoje: () => string) {
  const router = Router()

  router.get('/', async (req, res) => {
    res.json(await listarCofresDoUsuario(db, usuarioAtual(req)))
  })

  router.get('/resumo', async (req, res) => {
    res.json(await calcularResumoCofres(db, usuarioAtual(req)))
  })

  router.post('/', async (req, res) => {
    const dados = validar(criarCofreSchema, req.body)
    res.status(201).json(await inserirCofre(db, usuarioAtual(req), dados, hoje()))
  })

  router.get('/aportes', async (req, res) => {
    const cofreId = req.query.cofreId === undefined ? undefined : validar(idParam, req.query.cofreId)
    res.json(await listarAportes(db, usuarioAtual(req), cofreId))
  })

  router.post('/aportes', async (req, res) => {
    const dados = validar(aporteSchema, req.body)
    const criado = await inserirAporte(db, usuarioAtual(req), dados, hoje())
    res.status(201).json(criado!.cofre)
  })

  router.delete('/aportes/:id', async (req, res) => {
    const id = validar(idParam, req.params.id)
    if (!await excluirAporte(db, usuarioAtual(req), id)) throw naoEncontrado('Aporte não encontrado.')
    res.status(204).end()
  })

  router.get('/:id', async (req, res) => {
    const id = validar(idParam, req.params.id)
    res.json(await buscarCofre(db, id, usuarioAtual(req)))
  })

  router.get('/:id/aportes', async (req, res) => {
    const id = validar(idParam, req.params.id)
    const userId = usuarioAtual(req)
    await buscarCofre(db, id, userId)
    res.json(await listarAportes(db, userId, id))
  })

  router.put('/:id', async (req, res) => {
    const id = validar(idParam, req.params.id)
    const dados = validar(cofreSchema, req.body)
    const userId = usuarioAtual(req)
    const atualizados = await db.query<{ id: number }>(
      'update cofres set nome = $3, meta = $4::numeric where id = $1 and user_id = $2 returning id::int as id',
      [id, userId, dados.nome, centavosParaBanco(dados.meta)],
    )
    if (atualizados.length === 0) throw naoEncontrado('Meta não encontrada.')
    res.json(await buscarCofre(db, id, userId))
  })

  router.delete('/:id', async (req, res) => {
    const id = validar(idParam, req.params.id)
    // Os aportes da meta são removidos junto (on delete cascade).
    const removidos = await db.query<{ id: number }>(
      'delete from cofres where id = $1 and user_id = $2 returning id::int as id',
      [id, usuarioAtual(req)],
    )
    if (removidos.length === 0) throw naoEncontrado('Meta não encontrada.')
    res.status(204).end()
  })

  return router
}
