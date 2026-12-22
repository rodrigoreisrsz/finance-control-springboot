import { Router } from 'express'
import { z } from 'zod'
import type { Database, Queryable } from '../db/database.js'
import { inferirCategoria } from '../domain/calculos.js'
import { naoEncontrado } from '../lib/errors.js'
import { centavosDoBanco, centavosParaBanco, emReais } from '../lib/money.js'
import { dataIso, idParam, textoObrigatorio, validar, valorPositivo } from '../lib/validation.js'
import { usuarioAtual } from '../middleware/auth.js'

export const registroSchema = z.object({
  nome: textoObrigatorio('o nome do registro', 100),
  valor: valorPositivo('um valor'),
  data: dataIso('Escolha uma data válida para o registro.'),
  descricao: z
    .string()
    .trim()
    .max(300, 'A descrição deve ter no máximo 300 caracteres.')
    .nullish()
    .transform((d) => d ?? ''),
  tipoRegistro: z.enum(['GANHO', 'GASTO'], { error: 'Informe o tipo do registro: GANHO ou GASTO.' }),
})

export interface RegistroRow {
  id: number
  nome: string
  valor: string
  descricao: string
  data: string
  tipo_registro: 'GANHO' | 'GASTO'
}

export const COLUNAS_REGISTRO =
  'id::int as id, nome, valor::text as valor, descricao, data::text as data, tipo_registro::text as tipo_registro'

export function registroParaJson(row: RegistroRow) {
  return {
    id: row.id,
    nome: row.nome,
    valor: emReais(centavosDoBanco(row.valor)),
    data: row.data,
    descricao: row.descricao,
    tipoRegistro: row.tipo_registro,
    categoria: inferirCategoria(`${row.nome} ${row.descricao}`),
  }
}

export async function listarRegistrosDoUsuario(
  db: Queryable,
  userId: number,
  intervalo: { inicio: string | null; fim: string | null } = { inicio: null, fim: null },
  ordem: 'asc' | 'desc' = 'desc',
) {
  return db.query<RegistroRow>(
    `select ${COLUNAS_REGISTRO} from registros
     where user_id = $1
       and ($2::date is null or data >= $2::date)
       and ($3::date is null or data <= $3::date)
     order by data ${ordem}, id ${ordem}`,
    [userId, intervalo.inicio, intervalo.fim],
  )
}

/** Devolve undefined quando a mensagem do Telegram já tinha gerado um registro. */
export async function inserirRegistro(
  db: Queryable,
  userId: number,
  dados: z.output<typeof registroSchema>,
  telegramUpdateId: number | null = null,
): Promise<RegistroRow | undefined> {
  const [row] = await db.query<RegistroRow>(
    `insert into registros (user_id, nome, valor, descricao, data, tipo_registro, telegram_update_id)
     values ($1, $2, $3::numeric, $4, $5::date, $6::tipo_registro, $7)
     on conflict (telegram_update_id) do nothing
     returning ${COLUNAS_REGISTRO}`,
    [userId, dados.nome, centavosParaBanco(dados.valor), dados.descricao, dados.data, dados.tipoRegistro, telegramUpdateId],
  )
  return row
}

export async function excluirRegistro(db: Queryable, userId: number, id: number): Promise<boolean> {
  const removidos = await db.query('delete from registros where id = $1 and user_id = $2 returning id', [id, userId])
  return removidos.length > 0
}

export function registrosRouter(db: Database) {
  const router = Router()

  router.get('/', async (req, res) => {
    const rows = await listarRegistrosDoUsuario(db, usuarioAtual(req))
    res.json(rows.map(registroParaJson))
  })

  router.get('/:id', async (req, res) => {
    const id = validar(idParam, req.params.id)
    const [row] = await db.query<RegistroRow>(
      `select ${COLUNAS_REGISTRO} from registros where id = $1 and user_id = $2`,
      [id, usuarioAtual(req)],
    )
    if (!row) throw naoEncontrado('Registro não encontrado.')
    res.json(registroParaJson(row))
  })

  router.post('/', async (req, res) => {
    const dados = validar(registroSchema, req.body)
    const row = await inserirRegistro(db, usuarioAtual(req), dados)
    res.status(201).json(registroParaJson(row!))
  })

  router.put('/:id', async (req, res) => {
    const id = validar(idParam, req.params.id)
    const dados = validar(registroSchema, req.body)
    const [row] = await db.query<RegistroRow>(
      `update registros
       set nome = $3, valor = $4::numeric, descricao = $5, data = $6::date, tipo_registro = $7::tipo_registro
       where id = $1 and user_id = $2
       returning ${COLUNAS_REGISTRO}`,
      [id, usuarioAtual(req), dados.nome, centavosParaBanco(dados.valor), dados.descricao, dados.data, dados.tipoRegistro],
    )
    if (!row) throw naoEncontrado('Registro não encontrado.')
    res.json(registroParaJson(row))
  })

  router.delete('/:id', async (req, res) => {
    const id = validar(idParam, req.params.id)
    if (!await excluirRegistro(db, usuarioAtual(req), id)) throw naoEncontrado('Registro não encontrado.')
    res.status(204).end()
  })

  return router
}
