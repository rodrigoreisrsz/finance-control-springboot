import './GoalCard.css'
import AnimatedNumber from './AnimatedNumber'

type GoalCardProps = {
    name: string
    current: number
    target: number
    /** Percentual calculado pela API (0 a 100). */
    percentage: number
}

function GoalCard({
    name,
    current,
    target,
    percentage
}: GoalCardProps){

    return(
        <article className="goal-card">
            <div className="goal-card-header">
                <h3>{name}</h3>
                <span><AnimatedNumber value={Math.round(percentage)} format="percent" /></span>
            </div>

            <div className="goal-progress-track"
            role="progressbar"
            aria-label={`Progresso da meta ${name}`}
            aria-valuenow={Math.round(percentage)}
            aria-valuemin={0}
            aria-valuemax={100}
            >
                <div className="goal-progress-fill goal-progress-enter"
                style={{ width: `${percentage}%` }}
                />

            </div>
            <p className="goal-values">
                <strong><AnimatedNumber value={current} /></strong>
                <span>de <AnimatedNumber value={target} /></span>
            </p>
        </article>
    )
}
export default GoalCard