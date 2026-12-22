import type { Cofre } from '../services/cofres'
import AnimatedNumber from './AnimatedNumber'
import './GoalCard.css'

const ESCALA = [0, 25, 50, 75, 100]

/** Progresso das metas na mesma escala de 0 a 100%, com percentual calculado pela API. */
function GoalTimeline({ cofres }: { cofres: Cofre[] }) {
  return (
    <div className="goals">
      <div className="goals-scale" aria-hidden="true">{ESCALA.map((v) => <span key={v} style={{ left: `${v}%` }}>{v}%</span>)}</div>
      {cofres.map((cofre) => (
        <article key={cofre.id} className="goal-row">
          <div className="goal-copy">
            <h3>{cofre.nome}</h3>
            <p><AnimatedNumber value={cofre.valorAtual} /> de <AnimatedNumber value={cofre.meta} /></p>
          </div>
          <div className="goal-track" role="progressbar" aria-label={`Progresso da meta ${cofre.nome}`} aria-valuenow={Math.round(cofre.percentual)} aria-valuemin={0} aria-valuemax={100}>
            {cofre.percentual > 0 && <i style={{ width: `${Math.min(cofre.percentual, 100)}%` }} />}
          </div>
        </article>
      ))}
    </div>
  )
}

export default GoalTimeline
