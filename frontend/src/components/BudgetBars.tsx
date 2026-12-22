import type { MesResumo } from '../services/financeiro'
import './BudgetBars.css'

/** Quanto das receitas de cada mês já foi gasto; o mês atual fica em destaque. */
function BudgetBars({ meses }: { meses: MesResumo[] }) {
  const colunas = meses.map((m) => ({ ...m, percentual: m.entradas > 0 ? Math.round((m.despesas / m.entradas) * 100) : null }))
  const topo = Math.max(100, ...colunas.map((c) => c.percentual ?? 0))

  return (
    <section className="card">
      <div className="card-band"><h2>Orçamento</h2><span className="budget-caption">Gasto sobre receitas</span></div>
      <ul className="card-body budget-bars">
        {colunas.map((c, i) => (
          <li key={c.mes} className={`${i === colunas.length - 1 ? 'atual' : ''}${(c.percentual ?? 0) > 100 ? ' excedido' : ''}`}>
            <span className="visually-hidden">{c.rotuloCompleto}: {c.percentual === null ? 'sem receitas' : `${c.percentual}% utilizado`}</span>
            <div aria-hidden="true">
              <b>{c.percentual === null ? '—' : `${c.percentual}%`}</b>
              <i style={{ height: `${((c.percentual ?? 0) / topo) * 100}%` }} />
            </div>
            <small aria-hidden="true">{c.rotulo}</small>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default BudgetBars
