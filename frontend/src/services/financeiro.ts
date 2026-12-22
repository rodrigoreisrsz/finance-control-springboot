import { apiJson } from './api'
import type { Cofre } from './cofres'
import type { Registro } from './registros'

export interface Totais {
  entradas: number
  despesas: number
  saldo: number
}

export interface MesResumo {
  mes: string
  rotulo: string
  rotuloCompleto: string
  entradas: number
  despesas: number
}

export interface Dashboard {
  hoje: string
  resumo: Totais & { guardado: number; quantidadeCofres: number; quantidadeRegistros: number }
  distribuicao: { totalMovimentado: number; percentualEntradas: number; percentualDespesas: number }
  mensal: MesResumo[]
  cofres: Cofre[]
}

export interface RelatorioMensal {
  mes: string
  rotulo: string
  quantidadeRegistros: number
  totais: Totais
  mesAnterior: { mes: string; rotulo: string; saldo: number }
  /** null quando o mês anterior não tem saldo para comparar. */
  variacaoPercentual: number | null
  historico: MesResumo[]
  categorias: Array<{ categoria: string; valor: number; percentual: number }>
  insights: string[]
}

export type Periodo =
  | 'current-month'
  | 'previous-month'
  | 'last-3-months'
  | 'last-6-months'
  | 'current-year'
  | 'previous-year'
  | 'all-time'
  | 'custom'

export interface RelatorioPeriodo {
  periodo: Periodo
  rotulo: string
  inicio: string | null
  fim: string | null
  quantidadeRegistros: number
  totais: Totais
  registros: Registro[]
}

export function buscarDashboard(): Promise<Dashboard> {
  return apiJson('/dashboard', 'Não foi possível carregar o resumo financeiro.')
}

/** `mes` no formato AAAA-MM; sem ele, a API usa o mês atual. */
export function buscarRelatorioMensal(mes?: string): Promise<RelatorioMensal> {
  const query = mes ? `?mes=${encodeURIComponent(mes)}` : ''
  return apiJson(`/relatorios/mensal${query}`, 'Não foi possível carregar o relatório.')
}

export function buscarRelatorioPeriodo(
  periodo: Periodo,
  inicio?: string,
  fim?: string,
  signal?: AbortSignal,
): Promise<RelatorioPeriodo> {
  const params = new URLSearchParams({ periodo })
  if (periodo === 'custom') {
    if (inicio) params.set('inicio', inicio)
    if (fim) params.set('fim', fim)
  }
  return apiJson(`/relatorios/periodo?${params}`, 'Não foi possível carregar o período selecionado.', { signal })
}
