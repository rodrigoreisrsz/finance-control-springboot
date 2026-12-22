import { chaveMes, isDataValida, mesDaData, somarMeses } from '../lib/dates.js'
import { parseValorEntrada } from '../lib/money.js'

export interface RegistroInterpretado {
  tipoRegistro: 'GANHO' | 'GASTO'
  centavos: number
  nome: string
  data: string
}

export type Interpretacao = { ok: true; registro: RegistroInterpretado } | { ok: false; erro: string }

const falha = (erro: string): Interpretacao => ({ ok: false, erro })

const VERBOS_GASTO = 'gastei|gastamos|gasto|gastos|paguei|pagamos|comprei|compramos|despesa|saida'
const VERBOS_GANHO = 'ganhei|ganhamos|ganho|ganhos|recebi|recebemos|vendi|vendemos|receita|entrada'
export const VERBO = new RegExp(`\\b(?:(${VERBOS_GASTO})|(${VERBOS_GANHO}))\\b(?:\\s*:)?`, 'i')

const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

const NUMEROS: Record<string, number> = {
  um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10,
  onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18,
  dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80,
  noventa: 90, cem: 100, cento: 100, duzentos: 200, trezentos: 300, quatrocentos: 400, quinhentos: 500,
  seiscentos: 600, setecentos: 700, oitocentos: 800, novecentos: 900, mil: 1000,
}
const PALAVRA = `(?:${Object.keys(NUMEROS).join('|')})`
// Aceita também a forma mista "2 mil", mas nunca começa no meio de um número ("1,5 mil").
const EXTENSO = `(?<!\\d\\s*)(?<!\\d[.,])(?:\\b\\d{1,3}\\s+(?=mil\\b))?\\b${PALAVRA}(?:\\s+(?:e\\s+)?${PALAVRA})*\\b`
const MOEDA = '(?:r\\$|reais\\b|real\\b|contos?\\b|pilas?\\b)'
const NUMERO = '\\d+(?:[.,]\\d+)*'

/** Remove acentos trocando 1 caractere por 1, para que os índices continuem valendo no texto original. */
export function semAcentos(texto: string): string {
  return texto.replace(/[\u00c0-\u024f]/g, (c) => c.normalize('NFD').charAt(0))
}

function cortar(texto: string, inicio: number, tamanho: number, troca = ' , '): string {
  return texto.slice(0, inicio) + troca + texto.slice(inicio + tamanho)
}

function extensoParaNumero(texto: string): number {
  let total = 0
  for (const palavra of texto.toLowerCase().split(/\s+/)) {
    if (palavra === 'mil') total = (total || 1) * 1000
    else total += NUMEROS[palavra] ?? (Number(palavra) || 0)
  }
  return total
}

/** "vinte e cinco reais" -> "25 reais". A transcrição de áudio pode trazer valores por extenso. */
export function converterExtenso(texto: string): string {
  const trocar = (origem: string, regex: RegExp) => {
    let saida = ''
    let fim = 0
    for (const m of semAcentos(origem).matchAll(regex)) {
      saida += origem.slice(fim, m.index) + String(extensoParaNumero(m[0]))
      fim = m.index + m[0].length
    }
    return saida + origem.slice(fim)
  }

  // "2 mil e 500" -> "2500"
  const semMil = texto.replace(/(?<![\d.,]|\d\s+)\b(?:(\d{1,3})\s+)?mil\s+e\s+(\d{1,3})\b(?![.,]?\d)/gi,
    (_, milhares: string | undefined, resto: string) => String(Number(milhares ?? 1) * 1000 + Number(resto)))
  const comMoeda = trocar(semMil, new RegExp(`${EXTENSO}(?=\\s*(?:${MOEDA}|centavos?\\b))`, 'gi'))
  if (/\d/.test(comMoeda)) return comMoeda
  // "Gastei vinte, sorvete": sem moeda, só vale logo após o verbo e antes de vírgula ou preposição,
  // para não confundir com "comprei um sorvete".
  return trocar(comMoeda, new RegExp(
    `(?<=\\b(?:${VERBOS_GASTO}|${VERBOS_GANHO})\\s+)${EXTENSO}(?=\\s*(?:,|$|(?:com|em|no|na|de|do|da)\\b))`, 'gi'))
}

type DataExtraida = { data: string; resto: string } | { erro: string }

export function extrairData(texto: string, hoje: string): DataExtraida {
  const plano = semAcentos(texto)
  const pre = '(?:\\b(?:no|em|na|de|do)\\s+)?'
  const iso = (ano: number, mes: number, dia: number) =>
    `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`

  const comMes = (m: RegExpMatchArray, dia: number, mes: number, anoTexto?: string): DataExtraida => {
    const resto = cortar(texto, m.index!, m[0].length)
    const anoAtual = Number(hoje.slice(0, 4))
    let ano = anoAtual
    if (anoTexto) ano = anoTexto.length === 2 ? 2000 + Number(anoTexto) : Number(anoTexto)
    // Sem o ano, vale a ocorrência mais recente que já passou.
    else if (iso(anoAtual, mes, dia) > hoje) ano = anoAtual - 1
    const data = iso(ano, mes, dia)
    return isDataValida(data) ? { data, resto } : { erro: `A data "${m[0].trim()}" não existe.` }
  }

  const barra = new RegExp(`${pre}(?:dia\\s+)?\\b(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}|\\d{2}))?(?![\\d/])`, 'i').exec(plano)
  if (barra) return comMes(barra, Number(barra[1]), Number(barra[2]), barra[3])

  const extenso = new RegExp(
    `${pre}(?:dia\\s+)?\\b(\\d{1,2}|primeiro)[ºo°]?\\s+de\\s+(${MESES.join('|')})\\b(?:\\s+(?:de|do)\\s+(\\d{4}))?`, 'i').exec(plano)
  if (extenso) {
    const dia = /^\d/.test(extenso[1]!) ? Number(extenso[1]) : 1
    return comMes(extenso, dia, MESES.indexOf(extenso[2]!.toLowerCase()) + 1, extenso[3])
  }

  const relativa = new RegExp(`${pre}\\b(anteontem|ontem|hoje|amanha)\\b`, 'i').exec(plano)
  if (relativa) {
    const dias = { anteontem: -2, ontem: -1, hoje: 0, amanha: 1 }[relativa[1]!.toLowerCase()]!
    const data = new Date(`${hoje}T00:00:00Z`)
    data.setUTCDate(data.getUTCDate() + dias)
    return { data: data.toISOString().slice(0, 10), resto: cortar(texto, relativa.index, relativa[0].length) }
  }

  const soDia = new RegExp(`${pre}\\bdia\\s+(\\d{1,2})\\b`, 'i').exec(plano)
  if (soDia) {
    const dia = Number(soDia[1])
    if (dia < 1 || dia > 31) return { erro: `A data "${soDia[0].trim()}" não existe.` }
    let mes = mesDaData(hoje)
    let data = ''
    do {
      data = `${chaveMes(mes)}-${String(dia).padStart(2, '0')}`
      mes = somarMeses(mes, -1)
    } while (!isDataValida(data) || data > hoje)
    return { data, resto: cortar(texto, soDia.index, soDia[0].length) }
  }

  return { data: hoje, resto: texto }
}

type ValorExtraido = { centavos: number; resto: string } | { erro: string }

const SEM_VALOR = 'Não encontrei o valor.'
const VALOR_AMBIGUO = 'Encontrei mais de um número e não sei qual é o valor. Escreva "R$" junto do valor e envie um registro por vez.'

/** `valorPrimeiro`: num registro, o valor vem antes do produto; numa meta, vem depois do nome. */
export function extrairValor(texto: string, valorPrimeiro = true): ValorExtraido {
  const plano = semAcentos(texto)
  const mil = '(\\s*mil\\b)?'
  const marcados = [...plano.matchAll(new RegExp(
    `(?:r\\$\\s*(${NUMERO})${mil}(?:\\s*(?:reais|real)\\b)?|(?<![\\d.,])(${NUMERO})${mil}\\s*(?:de\\s+)?${MOEDA})(?:\\s*e\\s*(\\d{1,2})(?:\\s*centavos?\\b))?`, 'gi'))]
  if (marcados.length > 1) return { erro: VALOR_AMBIGUO }

  let m = marcados[0]
  let numero = m?.[1] ?? m?.[3]
  let milhar = m?.[2] ?? m?.[4]
  let extra = Number(m?.[5] ?? 0)

  if (!m) {
    const centavos = /\b(\d{1,2})\s*centavos?\b/i.exec(plano)
    if (centavos) return { centavos: Number(centavos[1]), resto: cortar(texto, centavos.index, centavos[0].length) }

    const soltos = [...plano.matchAll(new RegExp(`(${NUMERO})${mil}`, 'gi'))]
    m = soltos[0]
    if (!m) return { erro: SEM_VALOR }
    // "20, 2 sorvetes" é claro; "comprei 2 sorvetes 20" não é.
    if (soltos.length > 1 && !(valorPrimeiro && /^\s*,/.test(plano.slice(m.index + m[0].length)))) return { erro: VALOR_AMBIGUO }
    numero = m[1]
    milhar = m[2]
    extra = 0
  }

  const base = parseValorEntrada(numero)
  if (base === null) return { erro: `Não entendi o valor "${m[0].trim()}".` }
  return { centavos: base * (milhar ? 1000 : 1) + extra, resto: cortar(texto, m.index, m[0].length) }
}

export function limparNome(texto: string): string {
  const conectores = '(?:eu|com|em|no|na|nos|nas|de|do|da|dos|das|por|para|pra|pelo|pela|e|o|a|os|as|um|uma)'
  let nome = texto.replace(/\s+/g, ' ')
  let anterior
  do {
    anterior = nome
    nome = nome
      .replace(/\s*,(?:\s*,)*\s*/g, ', ')
      .replace(/^[\s,.;:!?-]+|[\s,.;:!?-]+$/g, '')
      .replace(new RegExp(`^${conectores}(?=[\\s,]|$)`, 'i'), '')
      .replace(new RegExp(`(?:^|[\\s,])${conectores}$`, 'i'), '')
  } while (nome !== anterior)
  return nome.charAt(0).toLocaleUpperCase('pt-BR') + nome.slice(1)
}

/**
 * Interpreta mensagens no padrão "Gastei 20R$, sorvete, hoje" e também frases
 * livres vindas de áudio ("gastei vinte reais com sorvete ontem").
 * Sem data, considera hoje.
 */
export function interpretarMensagem(mensagem: string, hoje: string): Interpretacao {
  const texto = converterExtenso(mensagem.normalize('NFC').replace(/\s+/g, ' ').trim())

  const verbo = VERBO.exec(semAcentos(texto))
  if (!verbo) return falha('Não sei se é ganho ou gasto. Comece com "Gastei" ou "Ganhei".')
  const semVerbo = cortar(texto, verbo.index, verbo[0].length, ' ')

  const data = extrairData(semVerbo, hoje)
  if ('erro' in data) return falha(data.erro)

  const valor = extrairValor(data.resto)
  if ('erro' in valor) return falha(valor.erro)

  const nome = limparNome(valor.resto)
  if (!nome) return falha('Faltou dizer o produto ou a origem do dinheiro.')

  return {
    ok: true,
    registro: { tipoRegistro: verbo[1] ? 'GASTO' : 'GANHO', centavos: valor.centavos, nome, data: data.data },
  }
}
