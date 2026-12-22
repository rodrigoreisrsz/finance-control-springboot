import type { RelatorioMensal } from '../services/financeiro'
import AnimatedNumber from './AnimatedNumber'
import './CategoryDonut.css'

const LIMITE = 4
const RAIO = 40
const VOLTA = 2 * Math.PI * RAIO

/** Rosca com as maiores categorias do mês; as demais são somadas em "Demais". */
function CategoryDonut({ categorias }: { categorias: RelatorioMensal['categorias'] }) {
  const demais = categorias.slice(LIMITE)
  const fatias = categorias.slice(0, LIMITE).map(({ categoria, percentual }) => ({ categoria, percentual }))
  if (demais.length) fatias.push({ categoria: 'Demais', percentual: demais.reduce((soma, c) => soma + c.percentual, 0) })
  const folga = fatias.length > 1 ? 2 : 0

  return (
    <div className="donut">
      <svg className="donut-ring chart-reveal" viewBox="0 0 100 100" aria-hidden="true">
        {fatias.map((fatia, i) => {
          const inicio = fatias.slice(0, i).reduce((soma, f) => soma + f.percentual, 0)
          const tamanho = Math.max(0.5, (fatia.percentual / 100) * VOLTA - folga)
          return <circle key={fatia.categoria} cx="50" cy="50" r={RAIO} className={`donut-slice cat-${i + 1}`} strokeDasharray={`${tamanho} ${VOLTA - tamanho}`} strokeDashoffset={-(inicio / 100) * VOLTA} />
        })}
      </svg>
      <ul className="donut-legend">
        {fatias.map((fatia, i) => (
          <li key={fatia.categoria}><i className={`cat-${i + 1}`} /><span>{fatia.categoria}</span><strong><AnimatedNumber value={fatia.percentual} format="percent" /></strong></li>
        ))}
      </ul>
    </div>
  )
}

export default CategoryDonut
