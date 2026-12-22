import { useEffect, useMemo, useState } from 'react'
import Sidebar from '../components/Sidebar'
import MonthlyChart from '../components/MonthlyChart'
import SummaryCard from '../components/SummaryCard'
import Topbar from '../components/Topbar'
import CategoryList from '../components/CategoryList'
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
      <main className="dashboard-content">
        <Topbar titulo="Relatórios" />

        <div className="canvas">
          <div className="month-nav">
            <button type="button" className="ghost-button" aria-label="Mês anterior" title="Mês anterior" onClick={() => navegarMes(-1)}>←</button>
            <input
              type="month"
              className="input"
              aria-label="Mês do relatório"
              value={monthValue}
              onChange={(event) => {
                const [year, month] = event.target.value.split('-').map(Number)
                if (year && month) {
                  setMesSelecionado(new Date(year, month - 1, 1))
                }
              }}
            />
            <button type="button" className="ghost-button" aria-label="Próximo mês" title="Próximo mês" onClick={() => navegarMes(1)}>→</button>
          </div>

          {erro && <div className="panel-alert error" role="alert">{erro}</div>}
          {loading ? <p className="empty-state">Carregando relatórios…</p> : !relatorio ? null : (
            <>
              <section className="kpis" aria-label="Totais do mês">
                <SummaryCard solid title="Saldo do período" value={saldoPeriodo} note={saldoPeriodo >= 0 ? 'Resultado positivo' : 'Resultado negativo'} trend={saldoPeriodo >= 0 ? 'good' : 'bad'} />
                <SummaryCard title="Total de receitas" value={totalEntradas} note={formatarMes(periodoAtual)} />
                <SummaryCard title="Total de despesas" value={totalDespesas} note={formatarMes(periodoAtual)} />
                <SummaryCard title="Variação no saldo" value={variacaoPeriodo} format="percent" note={variacaoPeriodo === null ? 'Sem saldo no mês anterior' : `Mês anterior: ${valorAnterior.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`} />
              </section>

              <div className="split">
                <MonthlyChart meses={mesesHistorico} titulo="Receitas e despesas" />
                <section className="card">
                  <div className="card-band"><h2>Por categoria</h2></div>
                  <div className="card-body">
                    {categoriaGastos.length === 0
                      ? <p className="empty-state">Nenhuma despesa no período.</p>
                      : <CategoryList categorias={categoriaGastos} limite={5} />}
                  </div>
                </section>
              </div>

              <section className="card">
                <div className="card-band"><h2>Observações</h2></div>
                <ul className="card-body insights">{insights.map((insight) => <li key={insight}>{insight}</li>)}</ul>
              </section>
            </>
          )}
        </div>
      </main>
    </div>
  )
}

export default RelatoriosPage
