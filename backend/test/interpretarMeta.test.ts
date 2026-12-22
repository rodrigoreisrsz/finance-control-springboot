import { describe, expect, it } from 'vitest'
import { encontrarMetas, interpretarMeta } from '../src/telegram/interpretarMeta.js'

const HOJE = '2026-12-21'

describe('interpretarMeta', () => {
  it.each([
    ['Definir nova meta: comprar um novo monitor -> 350R$', 'Comprar um novo monitor', 35000],
    ['Nova meta: iPhone 15 → R$ 5.000,00', 'IPhone 15', 500000],
    ['definir nova meta, iphone 15, 5 mil reais', 'Iphone 15', 500000],
    ['Nova meta, viagem, 2 mil', 'Viagem', 200000],
    ['Quero criar uma nova meta de 350 reais para comprar um monitor', 'Comprar um monitor', 35000],
    ['Criar meta entrada do apartamento no valor de 20 mil reais', 'Entrada do apartamento', 2000000],
    ['Definir nova meta comprar um novo monitor trezentos e cinquenta reais.', 'Comprar um novo monitor', 35000],
  ])('cria: %s', (texto, nome, centavos) => {
    expect(interpretarMeta(texto, HOJE)).toEqual({ ok: true, acao: 'criar', nome, centavos })
  })

  it.each([
    ['Meta do celular -> adicionar progresso de 300R$', 'Celular', 30000, HOJE],
    ['preogresso de 300 reais à meta do iphone 15', 'Iphone 15', 30000, HOJE],
    ['progreso de 300 reais à meta do iphone 15', 'Iphone 15', 30000, HOJE],
    ['Meta do celular adicionar progresso de trezentos reais', 'Celular', 30000, HOJE],
    ['Adicionar 300 reais na meta do celular', 'Celular', 30000, HOJE],
    ['Ontem guardei R$ 50,50 na meta viagem para a praia', 'Viagem para a praia', 5050, '2026-12-20'],
    ['Meta do iPhone 15 -> adicionar 300R$, 15/12', 'IPhone 15', 30000, '2026-12-15'],
    ['Meta: entrada do apartamento -> adicionar 300', 'Entrada do apartamento', 30000, HOJE],
    ['Meta depósito do aluguel -> adicionar 300', 'Depósito do aluguel', 30000, HOJE],
  ])('progresso: %s', (texto, nome, centavos, data) => {
    expect(interpretarMeta(texto, HOJE)).toEqual({ ok: true, acao: 'progresso', nome, centavos, data })
  })

  it.each(['Gastei 20R$, sorvete, hoje', 'Gastei 50, meta de leitura', 'Adicionar 300 reais', 'Metade do aluguel, paguei 300'])(
    'não é meta: %s', (texto) => expect(interpretarMeta(texto, HOJE)).toBeNull())

  it.each([
    ['Nova meta: monitor', /valor/],
    ['Nova meta: 350 reais', /nome da meta/],
    ['Nova meta: iPhone 15, 5000', /mais de um/],
    ['Meta do celular', /Não entendi/],
    ['Adicionar 300 reais na meta', /qual é a meta/],
    ['Meta do celular -> adicionar progresso', /valor/],
  ])('recusa: %s', (texto, erro) => {
    expect(interpretarMeta(texto, HOJE)).toEqual({ ok: false, erro: expect.stringMatching(erro) })
  })
})

describe('encontrarMetas', () => {
  const metas = [{ nome: 'Celular' }, { nome: 'Celular da Ana' }, { nome: 'Comprar um novo monitor' }, { nome: 'Viagem à praia' }, { nome: 'Viagem ao Chile' }]
  it.each([
    ['celular', ['Celular']],
    ['monitor novo', ['Comprar um novo monitor']],
    ['viagem a praia', ['Viagem à praia']],
    ['viagem', ['Viagem à praia', 'Viagem ao Chile']],
    ['carro', []],
    ['um', []],
  ])('%s', (citado, nomes) => {
    expect(encontrarMetas(metas, citado).map((m) => m.nome)).toEqual(nomes)
  })
})
