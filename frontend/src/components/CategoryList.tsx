import type { RelatorioMensal } from '../services/financeiro'
import AnimatedNumber from './AnimatedNumber'
import './CategoryList.css'

type Props = { categorias: RelatorioMensal['categorias']; limite: number }

/** Maiores categorias em ordem; as que passam do limite são somadas em "Demais". */
function CategoryList({ categorias, limite }: Props) {
  const linhas = categorias.slice(0, limite)
  const resto = categorias.slice(limite)
  if (resto.length) {
    linhas.push({
      categoria: 'Demais',
      valor: resto.reduce((soma, c) => soma + c.valor, 0),
      percentual: resto.reduce((soma, c) => soma + c.percentual, 0),
    })
  }

  return (
    <ul className="category-list">
      {linhas.map(({ categoria, valor, percentual }, i) => (
        <li key={`${i}-${categoria}`}>
          <span className="category-name">{categoria}</span>
          <strong><AnimatedNumber value={valor} /></strong>
          <span className="category-bar" aria-hidden="true"><i style={{ width: `${Math.min(percentual, 100)}%` }} /></span>
          <small><AnimatedNumber value={percentual} format="percent" /></small>
        </li>
      ))}
    </ul>
  )
}

export default CategoryList
