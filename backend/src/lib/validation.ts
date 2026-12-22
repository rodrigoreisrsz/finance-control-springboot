import { z } from 'zod'
import { isDataValida } from './dates.js'
import { MAX_CENTAVOS, parseValorEntrada } from './money.js'
import { requisicaoInvalida } from './errors.js'

function converterValorPositivo(entrada: unknown, campo: string, ctx: z.RefinementCtx): number {
  const centavos = parseValorEntrada(entrada)
  if (centavos === null) {
    ctx.addIssue({ code: 'custom', message: `Informe ${campo} válido, com no máximo duas casas decimais.` })
    return z.NEVER
  }
  if (centavos <= 0) {
    ctx.addIssue({ code: 'custom', message: `${capitalizar(campo)} deve ser maior que zero.` })
    return z.NEVER
  }
  if (centavos > MAX_CENTAVOS) {
    ctx.addIssue({ code: 'custom', message: `${capitalizar(campo)} excede o limite permitido.` })
    return z.NEVER
  }
  return centavos
}

/** Valor monetário positivo, convertido para centavos. */
export const valorPositivo = (campo: string) =>
  z.unknown().transform((entrada, ctx) => converterValorPositivo(entrada, campo, ctx))

/** Como valorPositivo, mas ausente, vazio ou zero resulta em undefined. */
export const valorPositivoOpcional = (campo: string) =>
  z.unknown().optional().transform((entrada, ctx) => {
    if (entrada === undefined || entrada === null || entrada === '' || parseValorEntrada(entrada) === 0) {
      return undefined
    }
    return converterValorPositivo(entrada, campo, ctx)
  })

export const dataIso = (mensagem = 'Informe uma data válida no formato AAAA-MM-DD.') =>
  z.string({ error: mensagem }).refine(isDataValida, mensagem)

export const textoObrigatorio = (campo: string, max: number) =>
  z
    .string({ error: `Informe ${campo}.` })
    .trim()
    .min(1, `Informe ${campo}.`)
    .max(max, `${capitalizar(campo)} deve ter no máximo ${max} caracteres.`)

export const idParam = z.coerce
  .number({ error: 'Identificador inválido.' })
  .int('Identificador inválido.')
  .positive('Identificador inválido.')
  .max(Number.MAX_SAFE_INTEGER, 'Identificador inválido.')

/** Valida e devolve os dados, ou lança 400 com a primeira mensagem de erro. */
export function validar<T extends z.ZodType>(schema: T, dados: unknown): z.output<T> {
  const resultado = schema.safeParse(dados)
  if (!resultado.success) {
    throw requisicaoInvalida(resultado.error.issues[0]?.message ?? 'Dados inválidos.')
  }
  return resultado.data
}

function capitalizar(texto: string) {
  const semArtigo = texto.replace(/^(o|a|um|uma) /, '')
  return semArtigo.charAt(0).toUpperCase() + semArtigo.slice(1)
}
