import { describe, expect, it } from 'vitest'
import { interpretarMensagem } from '../src/telegram/interpretar.js'

const HOJE = '2026-12-21'

describe('interpretarMensagem', () => {
  it.each([
    ['Gastei 20R$, sorvete, hoje', 'GASTO', 2000, 'Sorvete', HOJE],
    ['Ganhei R$ 1.500,00, freela, ontem', 'GANHO', 150000, 'Freela', '2026-12-20'],
    ['Paguei 89,90, internet, 15/12', 'GASTO', 8990, 'Internet', '2026-12-15'],
    ['gasto 20,sorvete,anteontem', 'GASTO', 2000, 'Sorvete', '2026-12-19'],
    ['Gastei 20, 2 sorvetes, hoje', 'GASTO', 2000, '2 sorvetes', HOJE],
    ['Gastei 50, mercado, pão, hoje', 'GASTO', 5000, 'Mercado, pão', HOJE],
    ['Recebi 100 reais da venda do sofá', 'GANHO', 10000, 'Venda do sofá', HOJE],
    ['Hoje gastei 20 reais com sorvete.', 'GASTO', 2000, 'Sorvete', HOJE],
    ['Comprei 2 sorvetes por 20 reais', 'GASTO', 2000, '2 sorvetes', HOJE],
    ['Gastei vinte e cinco reais e cinquenta centavos no almoço ontem', 'GASTO', 2550, 'Almoço', '2026-12-20'],
    ['Gastei vinte, sorvete, hoje', 'GASTO', 2000, 'Sorvete', HOJE],
    ['Recebi mil e duzentos reais de aluguel', 'GANHO', 120000, 'Aluguel', HOJE],
    ['Recebi três mil e quinhentos reais, salário', 'GANHO', 350000, 'Salário', HOJE],
    ['Recebi 2 mil reais, salário, dia 5', 'GANHO', 200000, 'Salário', '2026-12-05'],
    ['Recebi 2 mil e quinhentos reais, salário', 'GANHO', 250000, 'Salário', HOJE],
    ['Recebi 2 mil e 500 reais, salário', 'GANHO', 250000, 'Salário', HOJE],
    ['Recebi mil e 500, salário', 'GANHO', 150000, 'Salário', HOJE],
    ['Recebi 1,5 mil reais, salário', 'GANHO', 150000, 'Salário', HOJE],
    ['Recebi 2 mil, salário', 'GANHO', 200000, 'Salário', HOJE],
    ['Recebi cento e vinte mil reais, herança', 'GANHO', 12000000, 'Herança', HOJE],
    ['Gastei 10 reais, café, dia 25', 'GASTO', 1000, 'Café', '2026-11-25'],
    ['Gastei 10 reais, café, 3 de novembro de 2025', 'GASTO', 1000, 'Café', '2025-11-03'],
    ['Gastei 10 reais, presente, 25/12', 'GASTO', 1000, 'Presente', '2025-12-25'],
    ['Gastei 10 reais, café, 01/02/26', 'GASTO', 1000, 'Café', '2026-02-01'],
    ['Gastei 50 centavos, bala', 'GASTO', 50, 'Bala', HOJE],
    ['Gastei 50, entrada do show, hoje', 'GASTO', 5000, 'Entrada do show', HOJE],
    ['Paguei 300 reais, conserto, amanhã', 'GASTO', 30000, 'Conserto', '2026-12-22'],
  ])('%s', (texto, tipoRegistro, centavos, nome, data) => {
    expect(interpretarMensagem(texto, HOJE)).toEqual({ ok: true, registro: { tipoRegistro, centavos, nome, data } })
  })

  it.each([
    ['20, sorvete, hoje', /ganho ou gasto/],
    ['Gastei com sorvete hoje', /valor/],
    ['Comprei um sorvete hoje', /valor/],
    ['Gastei 20 reais hoje', /produto/],
    ['Comprei 2 sorvetes 20', /mais de um/],
    ['Ganhei 50 reais e gastei 20 reais', /mais de um/],
    ['Gastei 20, sorvete, 31/02', /não existe/],
    ['Gastei 10,005 reais, bala', /Não entendi o valor/],
  ])('recusa "%s"', (texto, erro) => {
    const r = interpretarMensagem(texto, HOJE)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.erro).toMatch(erro)
  })
})
