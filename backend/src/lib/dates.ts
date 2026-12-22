/**
 * Datas de calendário ('YYYY-MM-DD') sem fuso. "Hoje" é sempre calculado no
 * fuso configurado (APP_TIMEZONE), para que um registro feito às 22h em
 * São Paulo não caia no dia seguinte por causa do UTC.
 */

export interface Mes {
  ano: number
  /** 1 a 12 */
  mes: number
}

const DATA_ISO = /^(\d{4})-(\d{2})-(\d{2})$/
const MES_ISO = /^(\d{4})-(\d{2})$/

export function hojeNoFuso(timeZone: string, agora = new Date()): string {
  // en-CA formata como YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(agora)
}

export function isDataValida(valor: string): boolean {
  const match = DATA_ISO.exec(valor)
  if (!match) return false
  const [, ano, mes, dia] = match.map(Number) as [number, number, number, number]
  const data = new Date(Date.UTC(ano, mes - 1, dia))
  return data.getUTCFullYear() === ano && data.getUTCMonth() === mes - 1 && data.getUTCDate() === dia
}

export function parseMes(valor: string): Mes | null {
  const match = MES_ISO.exec(valor)
  if (!match) return null
  const ano = Number(match[1])
  const mes = Number(match[2])
  if (mes < 1 || mes > 12 || ano < 1900 || ano > 9999) return null
  return { ano, mes }
}

export function mesDaData(dataIso: string): Mes {
  return { ano: Number(dataIso.slice(0, 4)), mes: Number(dataIso.slice(5, 7)) }
}

export function somarMeses({ ano, mes }: Mes, quantidade: number): Mes {
  const indice = ano * 12 + (mes - 1) + quantidade
  return { ano: Math.floor(indice / 12), mes: (indice % 12) + 1 }
}

export function chaveMes({ ano, mes }: Mes): string {
  return `${ano}-${String(mes).padStart(2, '0')}`
}

export function primeiroDia(mes: Mes): string {
  return `${chaveMes(mes)}-01`
}

export function ultimoDia({ ano, mes }: Mes): string {
  const dia = new Date(Date.UTC(ano, mes, 0)).getUTCDate()
  return `${chaveMes({ ano, mes })}-${String(dia).padStart(2, '0')}`
}

/** Lista de `quantidade` meses terminando em `ultimo` (inclusive), em ordem cronológica. */
export function mesesAte(ultimo: Mes, quantidade: number): Mes[] {
  return Array.from({ length: quantidade }, (_, i) => somarMeses(ultimo, i - (quantidade - 1)))
}

const NOMES_MESES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
]

export function rotuloMesCurto({ mes }: Mes): string {
  return NOMES_MESES[mes - 1]!.slice(0, 3)
}

export function rotuloMesLongo({ ano, mes }: Mes): string {
  return `${NOMES_MESES[mes - 1]} de ${ano}`
}

export function dataBr(dataIso: string): string {
  const [ano, mes, dia] = dataIso.split('-')
  return `${dia}/${mes}/${ano}`
}

export const PERIODOS = [
  'current-month',
  'previous-month',
  'last-3-months',
  'last-6-months',
  'current-year',
  'previous-year',
  'all-time',
  'custom',
] as const

export type Periodo = (typeof PERIODOS)[number]

export interface Intervalo {
  inicio: string | null
  fim: string | null
  rotulo: string
}

/**
 * Resolve um período nomeado em um intervalo de datas (inclusivo).
 * Retorna null para um período personalizado inválido.
 */
export function resolverPeriodo(
  periodo: Periodo,
  hoje: string,
  inicioCustom?: string,
  fimCustom?: string,
): Intervalo | null {
  const mesAtual = mesDaData(hoje)
  const ano = mesAtual.ano
  let inicio: string
  let fim: string

  switch (periodo) {
    case 'current-month':
      inicio = primeiroDia(mesAtual)
      fim = hoje
      break
    case 'previous-month': {
      const anterior = somarMeses(mesAtual, -1)
      inicio = primeiroDia(anterior)
      fim = ultimoDia(anterior)
      break
    }
    case 'last-3-months':
      inicio = primeiroDia(somarMeses(mesAtual, -2))
      fim = hoje
      break
    case 'last-6-months':
      inicio = primeiroDia(somarMeses(mesAtual, -5))
      fim = hoje
      break
    case 'current-year':
      inicio = `${ano}-01-01`
      fim = hoje
      break
    case 'previous-year':
      inicio = `${ano - 1}-01-01`
      fim = `${ano - 1}-12-31`
      break
    case 'all-time':
      return { inicio: null, fim: null, rotulo: 'Todo o histórico disponível' }
    case 'custom':
      if (!inicioCustom || !fimCustom || !isDataValida(inicioCustom) || !isDataValida(fimCustom)) return null
      if (inicioCustom > fimCustom) return null
      inicio = inicioCustom
      fim = fimCustom
      break
  }

  return { inicio, fim, rotulo: `${dataBr(inicio)} a ${dataBr(fim)}` }
}
