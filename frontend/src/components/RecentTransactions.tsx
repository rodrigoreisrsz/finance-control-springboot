import { useState } from 'react'
import type { Registro } from '../services/registros'
import AnimatedNumber from './AnimatedNumber'
import Icon from './Icon'
import './RecentTransactions.css'

type Props = { registros: Registro[]; search?: string; carregando?: boolean }

const VISIVEIS = 4

const dataPt = (value: string) => {
  if (!value) return '—'
  const [year, month, day] = value.split('-')
  return year && month && day ? `${day}/${month}/${year}` : value
}

function RecentTransactions({ registros, search = '', carregando = false }: Props) {
  const [expandido, setExpandido] = useState(false)
  // A API já devolve os registros do mais recente para o mais antigo.
  const termo = search.trim().toLowerCase()
  const encontrados = registros.filter((r) => !termo || `${r.nome} ${r.descricao ?? ''}`.toLowerCase().includes(termo))
  const lista = expandido || termo ? encontrados : encontrados.slice(0, VISIVEIS)

  return (
    <section className="panel transactions">
      <div className="panel-heading">
        <h2>{termo ? `Resultados (${encontrados.length})` : 'Últimas transações'}</h2>
        {!termo && registros.length > VISIVEIS && (
          <button type="button" className="text-link" aria-expanded={expandido} onClick={() => setExpandido((atual) => !atual)}>{expandido ? 'Ver menos' : 'Ver todas →'}</button>
        )}
      </div>
      {lista.length === 0 ? <p className="empty-state">{carregando ? 'Carregando transações…' : 'Nenhuma transação encontrada.'}</p> : (
        <ul className="transactions-list">
          {lista.map((r) => {
            const ganho = r.tipoRegistro === 'GANHO'
            return (
              <li key={r.id}>
                <span className="transaction-icon"><Icon name={ganho ? 'up' : 'down'} size={18} /></span>
                <div className="transaction-copy"><strong>{r.nome}</strong><small>{r.descricao || (ganho ? 'Receita' : 'Despesa')}</small></div>
                <div className="transaction-value"><strong className={ganho ? 'ganho' : ''}>{ganho ? '+' : '−'} <AnimatedNumber value={r.valor} /></strong><small>{dataPt(r.data)}</small></div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

export default RecentTransactions
