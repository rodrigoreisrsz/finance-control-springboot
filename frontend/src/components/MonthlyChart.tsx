import type { MesResumo } from '../services/financeiro'
import './MonthlyChart.css'

type Props = { meses: MesResumo[] }
const moeda = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })

/** Exibe os totais mensais calculados pela API; aqui só se converte valor em altura de barra. */
function MonthlyChart({ meses }: Props) {
  const maxValue = Math.max(1, ...meses.flatMap((d) => [d.entradas, d.despesas]))
  return <section className="monthly-chart">
    <div className="section-heading"><div><h2>Entradas x despesas</h2><p className="chart-subtitles">Movimentação dos últimos seis meses</p></div></div>
    <div className="chart-legend"><span><i className="legend-income" /> Entradas</span><span><i className="legend-expense" /> Despesas</span></div>
    <div className="chart-bars" key={meses.map((item) => `${item.mes}:${item.entradas}:${item.despesas}`).join('|')}>
      {meses.map((item) => <div className="chart-month" key={item.mes}>
        <div className="chart-columns">
          <div className="chart-bar chart-income" style={{ height: `${item.entradas / maxValue * 100}%` }} title={`Entradas: ${moeda(item.entradas)}`} />
          <div className="chart-bar chart-expense" style={{ height: `${item.despesas / maxValue * 100}%` }} title={`Despesas: ${moeda(item.despesas)}`} />
        </div><span className="month-label">{item.rotulo}</span>
      </div>)}
    </div>
  </section>
}
export default MonthlyChart
