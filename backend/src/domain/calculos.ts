/**
 * Regras de cálculo financeiro. Funções puras sobre centavos inteiros,
 * usadas pelas rotas e cobertas por testes unitários.
 */
import { formatarBRL, percentual } from '../lib/money.js'

export interface Totais {
  entradas: number
  despesas: number
  saldo: number
}

export function totais(entradas: number, despesas: number): Totais {
  return { entradas, despesas, saldo: entradas - despesas }
}

/**
 * Proporção entre entradas e despesas em inteiros que sempre somam 100
 * (ou 0 e 0 quando não há movimentação).
 */
export function distribuicao(entradas: number, despesas: number) {
  const total = entradas + despesas
  if (total === 0) return { totalMovimentado: 0, percentualEntradas: 0, percentualDespesas: 0 }
  const percentualEntradas = Math.round((entradas / total) * 100)
  return { totalMovimentado: total, percentualEntradas, percentualDespesas: 100 - percentualEntradas }
}

export interface ProgressoCofre {
  valorAtual: number
  meta: number
  restante: number
  percentual: number
  metaAlcancada: boolean
}

export function progressoCofre(valorAtual: number, meta: number): ProgressoCofre {
  return {
    valorAtual,
    meta,
    restante: Math.max(meta - valorAtual, 0),
    percentual: Math.min(percentual(valorAtual, meta), 100),
    metaAlcancada: meta > 0 && valorAtual >= meta,
  }
}

/**
 * Progresso geral dos cofres. O excedente de uma meta já batida não conta
 * para as demais: um cofre com o dobro da meta não "completa" outro vazio.
 */
export function resumoCofres(cofres: Array<{ valorAtual: number; meta: number }>) {
  const totalGuardado = cofres.reduce((soma, c) => soma + c.valorAtual, 0)
  const totalMeta = cofres.reduce((soma, c) => soma + c.meta, 0)
  const guardadoAteAMeta = cofres.reduce((soma, c) => soma + Math.min(c.valorAtual, c.meta), 0)
  return {
    quantidade: cofres.length,
    totalGuardado,
    totalMeta,
    progressoGeral: Math.min(percentual(guardadoAteAMeta, totalMeta), 100),
  }
}

/**
 * Variação percentual do saldo em relação ao período anterior. Retorna null
 * quando não há base de comparação (saldo anterior igual a zero), em vez de
 * fingir que o saldo ficou "estável".
 */
export function variacaoPercentual(atual: number, anterior: number): number | null {
  if (anterior === 0) return null
  return Math.round(((atual - anterior) / Math.abs(anterior)) * 1000) / 10
}

const CATEGORIAS: Array<[string, RegExp]> = [
  ['Moradia', /\b(aluguel|imovel|condominio|casa|moradia|iptu|prestacao|luz|energia|agua|gas|internet)\b/],
  ['Alimentação', /\b(mercado|supermercado|alimentacao|comida|padaria|restaurante|lanches?|delivery|ifood|cafe|feira|acougue)\b/],
  ['Transporte', /\b(transporte|onibus|uber|99|combustivel|gasolina|etanol|carro|metro|taxi|estacionamento|pedagio)\b/],
  ['Saúde', /\b(saude|medico|farmacia|consulta|hospital|dentista|remedios?|exame|plano de saude)\b/],
  ['Educação', /\b(estudos?|cursos?|escola|faculdade|livros?|ensino|mensalidade)\b/],
  ['Lazer', /\b(lazer|cinema|streaming|netflix|spotify|jogos?|viagem|turismo|entretenimento|show)\b/],
]

/** Remove acentos e caixa para comparar "Farmácia" com "farmacia". */
export function normalizarTexto(texto: string): string {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

/** Infere a categoria de uma despesa a partir do nome e da descrição. */
export function inferirCategoria(texto: string): string {
  const normalizado = normalizarTexto(texto)
  for (const [categoria, padrao] of CATEGORIAS) {
    if (padrao.test(normalizado)) return categoria
  }
  return 'Outros'
}

export interface CategoriaDespesa {
  categoria: string
  valor: number
  percentual: number
}

export function despesasPorCategoria(despesas: Array<{ nome: string; descricao: string; valor: number }>): CategoriaDespesa[] {
  const mapa = new Map<string, number>()
  for (const despesa of despesas) {
    const categoria = inferirCategoria(`${despesa.nome} ${despesa.descricao}`)
    mapa.set(categoria, (mapa.get(categoria) ?? 0) + despesa.valor)
  }
  const total = despesas.reduce((soma, d) => soma + d.valor, 0)
  return [...mapa.entries()]
    .sort(([nomeA, a], [nomeB, b]) => b - a || nomeA.localeCompare(nomeB, 'pt-BR'))
    .map(([categoria, valor]) => ({ categoria, valor, percentual: percentual(valor, total, 1) }))
}

export function gerarInsights(dados: {
  quantidadeRegistros: number
  totais: Totais
  categorias: CategoriaDespesa[]
  variacao: number | null
  saldoAnterior: number
}): string[] {
  const { quantidadeRegistros, totais: t, categorias, variacao, saldoAnterior } = dados

  if (quantidadeRegistros === 0) {
    return ['Nenhum registro encontrado para este período. Cadastre ganhos ou gastos para gerar o resumo.']
  }

  const itens: string[] = []
  const maior = categorias[0]
  if (t.despesas > 0 && maior) {
    itens.push(`A categoria ${maior.categoria} concentra ${Math.round(maior.percentual)}% das despesas do período.`)
  }

  if (variacao === null) {
    itens.push(saldoAnterior === 0 && t.saldo !== 0
      ? 'Não há saldo no mês anterior para comparar a variação.'
      : 'Seu saldo permaneceu estável em comparação ao mês anterior.')
  } else if (variacao > 0) {
    itens.push(`Seu saldo melhorou ${formatarPercentual(variacao)} em comparação com o mês anterior.`)
  } else if (variacao < 0) {
    itens.push(`Seu saldo caiu ${formatarPercentual(Math.abs(variacao))} em comparação com o mês anterior.`)
  } else {
    itens.push('Seu saldo permaneceu estável em comparação ao mês anterior.')
  }

  if (t.saldo > 0) {
    itens.push(`Você manteve um saldo positivo de ${formatarBRL(t.saldo)} no período selecionado.`)
  } else if (t.saldo < 0) {
    itens.push(`Este mês ficou com déficit de ${formatarBRL(Math.abs(t.saldo))}. Uma revisão de gastos recorrentes pode ajudar.`)
  } else {
    itens.push('As entradas e as despesas do período se equilibraram exatamente.')
  }

  return itens.slice(0, 3)
}

function formatarPercentual(valor: number) {
  return `${valor.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`
}
