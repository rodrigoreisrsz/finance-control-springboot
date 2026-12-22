import { describe, expect, it } from 'vitest'
import {
  despesasPorCategoria,
  distribuicao,
  gerarInsights,
  inferirCategoria,
  progressoCofre,
  resumoCofres,
  totais,
  variacaoPercentual,
} from '../src/domain/calculos.js'
import { hojeNoFuso, resolverPeriodo, somarMeses, ultimoDia } from '../src/lib/dates.js'
import { centavosDoBanco, centavosParaBanco, parseValorEntrada } from '../src/lib/money.js'

describe('parseValorEntrada', () => {
  it.each([
    [1234.56, 123456],
    ['1234,56', 123456],
    ['1.234,56', 123456],
    ['1,234.56', 123456],
    ['R$ 1.234,56', 123456],
    ['1234.5', 123450],
    ['1.234', 123400],
    ['1.234.567', 123456700],
    // Em pt-BR, ponto seguido de três dígitos agrupa milhares.
    ['10.005', 1000500],
    ['0,1', 10],
    ['10', 1000],
  ])('converte %s em %i centavos', (entrada, esperado) => {
    expect(parseValorEntrada(entrada)).toBe(esperado)
  })

  it.each([['abc'], ['1,2,3'], ['10,005'], [10.005], ['-5'], [''], [null], [Number.NaN], ['1.23.4']])(
    'rejeita %s',
    (entrada) => {
      expect(parseValorEntrada(entrada)).toBeNull()
    },
  )

  it('soma sem erro de ponto flutuante', () => {
    const soma = (parseValorEntrada(0.1) ?? 0) + (parseValorEntrada(0.2) ?? 0)
    expect(centavosParaBanco(soma)).toBe('0.30')
  })
})

describe('centavos do banco', () => {
  it('lê numeric em texto de forma exata', () => {
    expect(centavosDoBanco('1234.5')).toBe(123450)
    expect(centavosDoBanco('-0.07')).toBe(-7)
    expect(centavosDoBanco('0')).toBe(0)
    expect(centavosParaBanco(-7)).toBe('-0.07')
  })
})

describe('cofres', () => {
  it('calcula restante e percentual limitado a 100%', () => {
    expect(progressoCofre(15000, 10000)).toEqual({
      valorAtual: 15000, meta: 10000, restante: 0, percentual: 100, metaAlcancada: true,
    })
    expect(progressoCofre(2500, 10000).percentual).toBe(25)
  })

  it('não usa o excedente de uma meta para completar outra', () => {
    const resumo = resumoCofres([
      { valorAtual: 20000, meta: 10000 },
      { valorAtual: 0, meta: 10000 },
    ])
    expect(resumo.totalGuardado).toBe(20000)
    expect(resumo.progressoGeral).toBe(50)
  })
})

describe('distribuição e variação', () => {
  it('percentuais sempre somam 100', () => {
    const d = distribuicao(1, 2)
    expect(d.percentualEntradas + d.percentualDespesas).toBe(100)
    expect(distribuicao(0, 0)).toEqual({ totalMovimentado: 0, percentualEntradas: 0, percentualDespesas: 0 })
  })

  it('variação sem base de comparação é null', () => {
    expect(variacaoPercentual(1000, 0)).toBeNull()
    expect(variacaoPercentual(1500, 1000)).toBe(50)
    expect(variacaoPercentual(-500, 1000)).toBe(-150)
    expect(variacaoPercentual(500, -1000)).toBe(150)
  })
})

describe('categorias', () => {
  it('reconhece palavras com acento', () => {
    expect(inferirCategoria('Farmácia do bairro')).toBe('Saúde')
    expect(inferirCategoria('Remédio')).toBe('Saúde')
    expect(inferirCategoria('Ônibus')).toBe('Transporte')
    expect(inferirCategoria('Condomínio')).toBe('Moradia')
    expect(inferirCategoria('Café da manhã')).toBe('Alimentação')
  })

  it('não confunde palavras parecidas', () => {
    expect(inferirCategoria('Presente de casamento')).toBe('Outros')
  })

  it('agrupa e ordena por valor', () => {
    const categorias = despesasPorCategoria([
      { nome: 'Mercado', descricao: '', valor: 3000 },
      { nome: 'Aluguel', descricao: '', valor: 6000 },
      { nome: 'Padaria', descricao: '', valor: 1000 },
    ])
    expect(categorias).toEqual([
      { categoria: 'Moradia', valor: 6000, percentual: 60 },
      { categoria: 'Alimentação', valor: 4000, percentual: 40 },
    ])
  })
})

describe('insights', () => {
  it('não chama de positivo um saldo negativo', () => {
    const insights = gerarInsights({
      quantidadeRegistros: 2,
      totais: totais(1000, 5000),
      categorias: [],
      variacao: null,
      saldoAnterior: 0,
    })
    expect(insights.join(' ')).not.toMatch(/saldo positivo/)
    expect(insights.join(' ')).toMatch(/déficit de R\$\s40,00/)
  })
})

describe('datas', () => {
  it('usa o fuso configurado para "hoje"', () => {
    // 21/12/2026 às 01:30 UTC ainda é dia 20 em São Paulo.
    expect(hojeNoFuso('America/Sao_Paulo', new Date('2026-12-21T01:30:00Z'))).toBe('2026-12-20')
  })

  it('navega meses na virada do ano', () => {
    expect(somarMeses({ ano: 2026, mes: 1 }, -1)).toEqual({ ano: 2025, mes: 12 })
    expect(ultimoDia({ ano: 2024, mes: 2 })).toBe('2024-02-29')
  })

  it('resolve períodos de relatório', () => {
    expect(resolverPeriodo('previous-month', '2026-01-15')).toEqual({
      inicio: '2025-12-01', fim: '2025-12-31', rotulo: '01/12/2025 a 31/12/2025',
    })
    expect(resolverPeriodo('last-3-months', '2026-12-21')?.inicio).toBe('2026-10-01')
    expect(resolverPeriodo('custom', '2026-12-21', '2026-12-10', '2026-12-01')).toBeNull()
    expect(resolverPeriodo('custom', '2026-12-21', '2026-02-30', '2026-03-01')).toBeNull()
  })
})
