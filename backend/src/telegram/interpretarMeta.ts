import { normalizarTexto } from '../domain/calculos.js'
import { converterExtenso, extrairData, extrairValor, limparNome, semAcentos, VERBO } from './interpretar.js'

export type InterpretacaoMeta =
  | { ok: true; acao: 'criar'; nome: string; centavos: number }
  | { ok: true; acao: 'progresso'; nome: string; centavos: number; data: string }
  | { ok: false; erro: string }

const falha = (erro: string): InterpretacaoMeta => ({ ok: false, erro })

const CRIAR = new RegExp(
  '^[\\s,.]*(?:(?:eu\\s+)?(?:quero|vou)\\s+)?' +
  '(?:(?:definir|define|defina|criar|cria|crie|cadastrar|cadastra|cadastre|adicionar|adiciona|adicione)\\s+(?:(?:uma|a|minha)\\s+)?(?:nova\\s+)?|(?:uma\\s+)?nova\\s+)' +
  'meta\\b(?:\\s+nova\\b)?\\s*:?', 'i')

// Tolera erros de digitação comuns: "preogresso", "progreso", "pogresso".
const PROGRESSO = 'pr?[eo]{1,2}gr?ess?o'
const COMANDO_PROGRESSO = '(?:adicionar|adiciona|adicione|adicionei|colocar|coloca|coloque|coloquei|guardar|guarda|guarde|guardei|' +
  'depositar|deposita|deposite|depositei|juntar|juntei|aportar|aportei|somar|soma|some|' + PROGRESSO + '|aporte|deposito)'

/** "Meta do celular , adicionar progresso de ," -> "Celular" */
function nomeDaMeta(depoisDeMeta: string): string {
  for (const trecho of depoisDeMeta.split(',')) {
    const nome = limparNome(trecho.replace(/^\s*:/, ''))
    if (!nome) continue
    // Sem vírgula nem seta ("meta do celular adicionar 300"), o nome acaba onde começa o comando.
    const comando = new RegExp(`\\s${COMANDO_PROGRESSO}\\b`, 'i').exec(semAcentos(nome))
    return comando ? limparNome(nome.slice(0, comando.index)) : nome
  }
  return ''
}

/**
 * Interpreta "Definir nova meta: comprar um monitor -> 350R$" e
 * "Meta do celular -> adicionar progresso de 300R$", em texto ou áudio.
 * Devolve null quando a mensagem não fala de metas e deve seguir como registro.
 */
export function interpretarMeta(mensagem: string, hoje: string): InterpretacaoMeta | null {
  const texto = converterExtenso(
    mensagem.normalize('NFC').replace(/\s*(?:[-–—=]+>|→|➜|➡️?)\s*/gu, ' , ').replace(/\s+/g, ' ').trim())
  const plano = semAcentos(texto)

  const criar = CRIAR.exec(plano)
  if (criar) {
    const valor = extrairValor(texto.slice(criar[0].length), false)
    if ('erro' in valor) return falha(valor.erro)
    const nome = limparNome(valor.resto.replace(/\b(?:no|com|de)\s+(?:o\s+)?valor(?:\s+de)?\s*(?=,)/gi, ' '))
    if (!nome) return falha('Faltou dizer o nome da meta.')
    return { ok: true, acao: 'criar', nome, centavos: valor.centavos }
  }

  const meta = /\bmeta\b/i.exec(plano)
  if (!meta) return null
  const verbo = VERBO.exec(plano)
  // "Gastei 50, meta de leitura" é um gasto cujo nome contém "meta".
  if (verbo && verbo.index < meta.index) return null
  if (!new RegExp(`\\b${COMANDO_PROGRESSO}\\b`, 'i').test(plano)) {
    return verbo ? null : falha('Não entendi o que fazer com a meta.')
  }

  const data = extrairData(texto, hoje)
  if ('erro' in data) return falha(data.erro)
  const valor = extrairValor(data.resto, false)
  if ('erro' in valor) return falha(valor.erro)

  const inicio = /\bmeta\b/i.exec(semAcentos(valor.resto))
  const nome = inicio ? nomeDaMeta(valor.resto.slice(inicio.index + inicio[0].length)) : ''
  if (!nome) return falha('Faltou dizer qual é a meta.')
  return { ok: true, acao: 'progresso', nome, centavos: valor.centavos, data: data.data }
}

const IGNORADAS = new Set(['a', 'o', 'as', 'os', 'um', 'uma', 'de', 'do', 'da', 'dos', 'das', 'e', 'em', 'no', 'na', 'para', 'pra'])
const palavras = (texto: string) => normalizarTexto(texto).match(/[\p{L}\p{N}]+/gu) ?? []

/**
 * Metas a que o nome citado pode se referir. O nome igual tem prioridade; sem
 * ele, "celular" encontra "Comprar um celular novo".
 */
export function encontrarMetas<T extends { nome: string }>(metas: T[], citado: string): T[] {
  const alvo = palavras(citado)
  const iguais = metas.filter((m) => palavras(m.nome).join(' ') === alvo.join(' '))
  if (iguais.length) return iguais
  const relevantes = alvo.filter((p) => !IGNORADAS.has(p))
  if (!relevantes.length) return []
  return metas.filter((m) => {
    const nome = new Set(palavras(m.nome))
    return relevantes.every((p) => nome.has(p))
  })
}
