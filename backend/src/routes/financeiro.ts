import { Router } from 'express'
import { z } from 'zod'
import type { Database, Queryable } from '../db/database.js'
import {
  despesasPorCategoria,
  distribuicao,
  gerarInsights,
  totais,
  variacaoPercentual,
} from '../domain/calculos.js'
import {
  chaveMes,
  mesDaData,
  mesesAte,
  parseMes,
  PERIODOS,
  primeiroDia,
  resolverPeriodo,
  rotuloMesCurto,
  rotuloMesLongo,
  somarMeses,
  ultimoDia,
  type Mes,
} from '../lib/dates.js'
import { requisicaoInvalida } from '../lib/errors.js'
import { centavosDoBanco, emReais } from '../lib/money.js'
import { validar } from '../lib/validation.js'
import { usuarioAtual } from '../middleware/auth.js'
import { calcularResumoCofres, listarCofresDoUsuario } from './cofres.js'
import { listarRegistrosDoUsuario, registroParaJson } from './registros.js'

interface Intervalo {
  inicio: string | null
  fim: string | null
}

const TODO_O_PERIODO: Intervalo = { inicio: null, fim: null }

const FILTRO_INTERVALO = `user_id = $1
  and ($2::date is null or data >= $2::date)
  and ($3::date is null or data <= $3::date)`

async function somarTotais(db: Queryable, userId: number, intervalo: Intervalo) {
  const [row] = await db.query<{ entradas: string; despesas: string; quantidade: number }>(
    `select coalesce(sum(valor) filter (where tipo_registro = 'GANHO'), 0)::text as entradas,
            coalesce(sum(valor) filter (where tipo_registro = 'GASTO'), 0)::text as despesas,
            count(*)::int as quantidade
     from registros where ${FILTRO_INTERVALO}`,
    [userId, intervalo.inicio, intervalo.fim],
  )
  return {
    ...totais(centavosDoBanco(row?.entradas), centavosDoBanco(row?.despesas)),
    quantidade: row?.quantidade ?? 0,
  }
}

/** Entradas e despesas por mês, incluindo meses sem movimentação. */
async function serieMensal(db: Queryable, userId: number, ultimoMes: Mes, quantidade: number) {
  const meses = mesesAte(ultimoMes, quantidade)
  const rows = await db.query<{ mes: string; entradas: string; despesas: string }>(
    `select to_char(data, 'YYYY-MM') as mes,
            coalesce(sum(valor) filter (where tipo_registro = 'GANHO'), 0)::text as entradas,
            coalesce(sum(valor) filter (where tipo_registro = 'GASTO'), 0)::text as despesas
     from registros where ${FILTRO_INTERVALO}
     group by 1`,
    [userId, primeiroDia(meses[0]!), ultimoDia(ultimoMes)],
  )
  const porMes = new Map(rows.map((r) => [r.mes, r]))
  return meses.map((mes) => {
    const row = porMes.get(chaveMes(mes))
    return {
      mes: chaveMes(mes),
      rotulo: rotuloMesCurto(mes),
      rotuloCompleto: rotuloMesLongo(mes),
      entradas: emReais(centavosDoBanco(row?.entradas)),
      despesas: emReais(centavosDoBanco(row?.despesas)),
    }
  })
}

function totaisEmReais(t: { entradas: number; despesas: number; saldo: number }) {
  return { entradas: emReais(t.entradas), despesas: emReais(t.despesas), saldo: emReais(t.saldo) }
}

const relatorioMensalQuery = z.object({
  mes: z.string().optional(),
})

const periodoQuery = z.object({
  periodo: z.enum(PERIODOS, { error: 'Período inválido.' }).default('current-month'),
  inicio: z.string().optional(),
  fim: z.string().optional(),
})

export function financeiroRouter(db: Database, hoje: () => string) {
  const router = Router()

  router.get('/saldo', async (req, res) => {
    const t = await somarTotais(db, usuarioAtual(req), TODO_O_PERIODO)
    res.json(totaisEmReais(t))
  })

  router.get('/dashboard', async (req, res) => {
    const userId = usuarioAtual(req)
    const mesAtual = mesDaData(hoje())
    const [t, cofres, resumoCofres, mensal] = await Promise.all([
      somarTotais(db, userId, TODO_O_PERIODO),
      listarCofresDoUsuario(db, userId),
      calcularResumoCofres(db, userId),
      serieMensal(db, userId, mesAtual, 6),
    ])
    const d = distribuicao(t.entradas, t.despesas)

    res.json({
      hoje: hoje(),
      resumo: {
        ...totaisEmReais(t),
        guardado: resumoCofres.totalGuardado,
        quantidadeCofres: resumoCofres.quantidade,
        quantidadeRegistros: t.quantidade,
      },
      distribuicao: {
        totalMovimentado: emReais(d.totalMovimentado),
        percentualEntradas: d.percentualEntradas,
        percentualDespesas: d.percentualDespesas,
      },
      mensal,
      cofres: cofres.slice(0, 3),
    })
  })

  router.get('/relatorios/mensal', async (req, res) => {
    const userId = usuarioAtual(req)
    const query = validar(relatorioMensalQuery, req.query)
    const mes = query.mes ? parseMes(query.mes) : mesDaData(hoje())
    if (!mes) throw requisicaoInvalida('Informe o mês no formato AAAA-MM.')

    const anterior = somarMeses(mes, -1)
    const intervaloMes = { inicio: primeiroDia(mes), fim: ultimoDia(mes) }

    const [t, tAnterior, historico, despesas] = await Promise.all([
      somarTotais(db, userId, intervaloMes),
      somarTotais(db, userId, { inicio: primeiroDia(anterior), fim: ultimoDia(anterior) }),
      serieMensal(db, userId, mes, 6),
      db.query<{ nome: string; descricao: string; valor: string }>(
        `select nome, descricao, valor::text as valor from registros
         where ${FILTRO_INTERVALO} and tipo_registro = 'GASTO'`,
        [userId, intervaloMes.inicio, intervaloMes.fim],
      ),
    ])

    const categorias = despesasPorCategoria(
      despesas.map((d) => ({ nome: d.nome, descricao: d.descricao, valor: centavosDoBanco(d.valor) })),
    )
    const variacao = variacaoPercentual(t.saldo, tAnterior.saldo)

    res.json({
      mes: chaveMes(mes),
      rotulo: rotuloMesLongo(mes),
      quantidadeRegistros: t.quantidade,
      totais: totaisEmReais(t),
      mesAnterior: { mes: chaveMes(anterior), rotulo: rotuloMesLongo(anterior), saldo: emReais(tAnterior.saldo) },
      variacaoPercentual: variacao,
      historico,
      categorias: categorias.map((c) => ({ ...c, valor: emReais(c.valor) })),
      insights: gerarInsights({
        quantidadeRegistros: t.quantidade,
        totais: t,
        categorias,
        variacao,
        saldoAnterior: tAnterior.saldo,
      }),
    })
  })

  router.get('/relatorios/periodo', async (req, res) => {
    const userId = usuarioAtual(req)
    const query = validar(periodoQuery, req.query)
    const intervalo = resolverPeriodo(query.periodo, hoje(), query.inicio, query.fim)
    if (!intervalo) {
      throw requisicaoInvalida('Informe datas válidas, com a data inicial anterior ou igual à final.')
    }

    const [t, registros] = await Promise.all([
      somarTotais(db, userId, intervalo),
      listarRegistrosDoUsuario(db, userId, intervalo, 'asc'),
    ])

    res.json({
      periodo: query.periodo,
      rotulo: intervalo.rotulo,
      inicio: intervalo.inicio,
      fim: intervalo.fim,
      quantidadeRegistros: t.quantidade,
      totais: totaisEmReais(t),
      registros: registros.map(registroParaJson),
    })
  })

  return router
}
