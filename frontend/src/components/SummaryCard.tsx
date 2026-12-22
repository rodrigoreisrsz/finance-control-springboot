import './SummaryCard.css'
import AnimatedNumber from './AnimatedNumber'
import Icon, { type IconName } from './Icon'

type SummaryCardProps = {
  title: string
  value: number
  description?: string
  /** Cor da descrição: verde quando a variação é favorável, vermelha quando não é. */
  trend?: 'good' | 'bad'
  icon: IconName
  tone: 'blue' | 'green' | 'red'
  animation?: 'income' | 'expense'
  entryOrder?: 1 | 2 | 3 | 4
}

function SummaryCard({ title, value, description, trend, icon, tone, animation, entryOrder }: SummaryCardProps) {
  return (
    <article className={`stat-card stat-${tone}${entryOrder ? ` page-stagger page-stagger-${entryOrder}` : ''}`}>
      <div className="stat-body">
        <h3>{title}</h3>
        <p className="stat-value"><AnimatedNumber value={value} /></p>
        {description && <p className={`stat-description${trend ? ` ${trend}` : ''}`}>{description}</p>}
      </div>
      <div className={`stat-icon${animation ? ` arrow-${animation}` : ''}`}><Icon name={icon} size={22} /></div>
    </article>
  )
}

export default SummaryCard
