import { useEffect, useMemo, useState } from 'react'
import Sidebar from '../components/Sidebar'
import MonthlyChart from '../components/MonthlyChart'
import SummaryCard from '../components/SummaryCard'
import Topbar from '../components/Topbar'
import AnimatedNumber from '../components/AnimatedNumber'
import { buscarRelatorioMensal, type RelatorioMensal } from '../services/financeiro'
import './RelatoriosPage.css'

const formatarMes = (date: Date) =>
  new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(date)

function RelatoriosPage() {
  const [relatorio, setRelatorio] = useState<RelatorioMensal | null>(null)
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState('')
  const [mesSelecionado, setMesSelecionado] = useState(() => new Date())

  const monthValue = `${mesSelecionado.getFullYear()}-${String(mesSelecionado.getMonth() + 1).padStart(2, '0')}`

  // Totais, histórico, categorias, variação e insights são calculados pela API.
  useEffect(() => {
    let ativo = true
    buscarRelatorioMensal(monthValue)
      .then((dados) => {
        if (!ativo) return
        setRelatorio(dados)
        setErro('')
      })
      .catch((error) => { if (ativo) setErro(error instanceof Error ? error.message : 'Não foi possível carregar o relatório.') })
      .finally(() => { if (ativo) setLoading(false) })
    return () => { ativo = false }
  }, [monthValue])

  const navegarMes = (passo: number) => {
    setMesSelecionado((atual) => new Date(atual.getFullYear(), atual.getMonth() + passo, 1))
  }

  const periodoAtual = useMemo(() => new Date(mesSelecionado.getFullYear(), mesSelecionado.getMonth(), 1), [mesSelecionado])
  const mesesHistorico = relatorio?.historico ?? []
  const totalEntradas = relatorio?.totais.entradas ?? 0
  const totalDespesas = relatorio?.totais.despesas ?? 0
  const saldoPeriodo = relatorio?.totais.saldo ?? 0
  const valorAnterior = relatorio?.mesAnterior.saldo ?? 0
  const variacaoPeriodo = relatorio?.variacaoPercentual ?? null
  const categoriaGastos = relatorio?.categorias ?? []
  const insights = relatorio?.insights ?? []

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="dashboard-content relatorios-page-content">
        <Topbar />

        <header className="relatorios-header page-stagger page-stagger-1">
          <div>
            <h1>Relatórios</h1>
            <p className="subtitle">Analise sua movimentação financeira e descubra oportunidades de economizar.</p>
          </div>

          <div className="relatorios-header-actions">
            <button type="button" className="ghost-button" onClick={() => navegarMes(-1)}>← Mês anterior</button>
            <input
              type="month"
              className="month-picker"
              aria-label="Mês do relatório"
              value={monthValue}
              onChange={(event) => {
                const [year, month] = event.target.value.split('-').map(Number)
                if (year && month) {
                  setMesSelecionado(new Date(year, month - 1, 1))
                }
              }}
            />
            <button type="button" className="ghost-button" onClick={() => navegarMes(1)}>Próximo mês →</button>
          </div>
        </header>

        {erro && <div className="panel-alert error" role="alert">{erro}</div>}
        {loading ? <div className="empty-state">Carregando relatórios…</div> : !relatorio ? null : (
          <>
            <section className="dashboard-stats relatorios-stats">
              <SummaryCard title="Total de receitas" value={totalEntradas} description={formatarMes(periodoAtual)} icon="up" tone="green" entryOrder={1} />
              <SummaryCard title="Total de despesas" value={totalDespesas} description={formatarMes(periodoAtual)} icon="down" tone="red" entryOrder={2} />
              <SummaryCard title="Saldo do período" value={saldoPeriodo} description={saldoPeriodo >= 0 ? 'Resultado positivo' : 'Resultado negativo'} trend={saldoPeriodo >= 0 ? 'good' : 'bad'} icon="wallet" tone="blue" entryOrder={3} />
            </section>

            <section className="relatorios-main-grid page-stagger page-stagger-3">
              <MonthlyChart meses={mesesHistorico} titulo="Receitas x despesas" />

              <aside className="panel">
                <div className="panel-heading"><h2>Insights do período</h2></div>

                <div className="insights-list">
                  {insights.map((insight) => (
                    <div key={insight} className="insight-item">
                      <span className="insight-bullet">✦</span>
                      <p>{insight}</p>
                    </div>
                  ))}
                </div>
              </aside>
            </section>

            <section className="relatorios-bottom-grid page-stagger page-stagger-4">
              <div className="panel">
                <div className="panel-heading"><h2>Despesas por categoria</h2></div>

                {categoriaGastos.length === 0 ? (
                  <div className="empty-state">Nenhuma despesa registrada para o período.</div>
                ) : (
                  <div className="category-list">
                    {categoriaGastos.slice(0, 5).map(({ categoria, valor, percentual }) => {
                      return (
                        <div key={`${categoria}-${valor}`} className="category-item">
                          <div className="category-row">
                            <span>{categoria}</span>
                            <strong><AnimatedNumber value={valor} /></strong>
                          </div>
                          <div className="category-bar">
                            <span className="chart-progress-enter" style={{ width: `${percentual}%` }} />
                          </div>
                          <small><AnimatedNumber value={percentual} format="percent" /> do total</small>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              <div className="panel">
                <div className="panel-heading"><h2>Variação no saldo</h2></div>

                <div className="comparison-summary">
                  <strong>{variacaoPeriodo === null ? '—' : <AnimatedNumber value={variacaoPeriodo} format="percent" decimals={1} />}</strong>
                  <span>{variacaoPeriodo === null ? 'sem saldo no mês anterior para comparar' : 'em relação ao mês anterior'}</span>
                </div>

                <div className="comparison-mini">
                  <div>
                    <label>Mês atual</label>
                    <strong><AnimatedNumber value={saldoPeriodo} /></strong>
                  </div>
                  <div>
                    <label>Mês anterior</label>
                    <strong><AnimatedNumber value={valorAnterior} /></strong>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  )
}

export default RelatoriosPage
