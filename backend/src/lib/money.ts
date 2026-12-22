/**
 * Todo valor monetário é manipulado em centavos inteiros. O banco guarda
 * numeric(14,2) e devolve texto exato; nenhuma conta usa ponto flutuante
 * sobre reais, o que evita erros como 0.1 + 0.2 = 0.30000000000000004.
 */

/** Maior valor aceito por numeric(14,2): 999.999.999.999,99. */
export const MAX_CENTAVOS = 99_999_999_999_999

const SOMENTE_DIGITOS = /^\d+$/

function inteiroEDecimais(inteiro: string, decimais: string): number | null {
  if (!SOMENTE_DIGITOS.test(inteiro) || (decimais && !/^\d{1,2}$/.test(decimais))) return null
  const centavos = Number(inteiro) * 100 + Number(decimais.padEnd(2, '0') || '0')
  return Number.isSafeInteger(centavos) ? centavos : null
}

/**
 * Converte um valor digitado pelo usuário em centavos. Aceita número JSON
 * (1234.5) ou texto nos formatos "1234,56", "1.234,56", "1234.56" e
 * "R$ 1.234,56". Retorna null para entradas ambíguas ou inválidas.
 */
export function parseValorEntrada(entrada: unknown): number | null {
  if (typeof entrada === 'number') {
    if (!Number.isFinite(entrada)) return null
    const centavos = Math.round(entrada * 100)
    // Rejeita mais de duas casas decimais (ex.: 10.005).
    if (Math.abs(entrada * 100 - centavos) > 1e-6) return null
    return Number.isSafeInteger(centavos) ? centavos : null
  }

  if (typeof entrada !== 'string') return null

  const texto = entrada.replace(/^\s*R\$\s*/i, '').replace(/\s+/g, '')
  if (!texto || texto.startsWith('-')) return null

  const temVirgula = texto.includes(',')
  const temPonto = texto.includes('.')

  if (temVirgula && temPonto) {
    // O separador que aparece por último é o decimal; o outro agrupa milhares.
    const decimal = texto.lastIndexOf(',') > texto.lastIndexOf('.') ? ',' : '.'
    const milhar = decimal === ',' ? '.' : ','
    const [inteiro = '', decimais = '', ...resto] = texto.split(decimal)
    if (resto.length) return null
    const grupos = inteiro.split(milhar)
    const gruposValidos = /^\d{1,3}$/.test(grupos[0] ?? '') && grupos.slice(1).every((g) => /^\d{3}$/.test(g))
    if (!gruposValidos) return null
    return inteiroEDecimais(grupos.join(''), decimais)
  }

  if (temVirgula) {
    const partes = texto.split(',')
    if (partes.length !== 2) return null
    return inteiroEDecimais(partes[0] ?? '', partes[1] ?? '')
  }

  if (temPonto) {
    // "1.234.567" ou "1.234" com grupos de três dígitos são milhares (pt-BR);
    // "1234.5" ou "1.50" são decimais.
    if (/^\d{1,3}(\.\d{3})+$/.test(texto)) return inteiroEDecimais(texto.replaceAll('.', ''), '')
    const partes = texto.split('.')
    if (partes.length !== 2) return null
    return inteiroEDecimais(partes[0] ?? '', partes[1] ?? '')
  }

  return inteiroEDecimais(texto, '')
}

/** Converte o texto de um numeric(…,2) vindo do banco ("-1234.5") em centavos. */
export function centavosDoBanco(valor: string | null | undefined): number {
  if (valor === null || valor === undefined || valor === '') return 0
  const match = /^(-)?(\d+)(?:\.(\d{1,2})\d*)?$/.exec(valor.trim())
  if (!match) throw new Error(`Valor monetário inválido vindo do banco: ${valor}`)
  const [, sinal, inteiro = '0', decimais = ''] = match
  const centavos = Number(inteiro) * 100 + Number(decimais.padEnd(2, '0'))
  return sinal ? -centavos : centavos
}

/** Converte centavos no literal aceito por numeric(…,2). */
export function centavosParaBanco(centavos: number): string {
  const sinal = centavos < 0 ? '-' : ''
  const absoluto = Math.abs(centavos)
  return `${sinal}${Math.trunc(absoluto / 100)}.${String(absoluto % 100).padStart(2, '0')}`
}

/** Valor em reais para a resposta JSON (12345 -> 123.45). */
export function emReais(centavos: number): number {
  return centavos / 100
}

const formatadorBRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export function formatarBRL(centavos: number): string {
  return formatadorBRL.format(centavos / 100)
}

/**
 * Percentual de `parte` sobre `total`, arredondado em `casas` decimais.
 * Retorna 0 quando o total é zero.
 */
export function percentual(parte: number, total: number, casas = 2): number {
  if (total === 0) return 0
  const fator = 10 ** casas
  return Math.round((parte / total) * 100 * fator) / fator
}
