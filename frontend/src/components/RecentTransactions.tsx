import { useState } from 'react'
import type { Registro } from '../services/registros'
import AnimatedNumber from './AnimatedNumber'
import Icon from './Icon'
import SearchField from './SearchField'
import './RecentTransactions.css'

type Props = { registros: Registro[]; carregando?: boolean }

const VISIVEIS = 5

const dataPt = (value: string) => {
  const [year, month, day] = (value ?? '').split('-')
  return year && month && day ? `${day}/${month}/${year}` : value
}

/** Últimas movimentações; "Ver tudo" abre a lista completa com busca. */
function RecentTransactions({ registros, carregando = false }: Props) {
  const [expandido, setExpandido] = useState(false)
  const [busca, setBusca] = useState('')
  // A API já devolve os registros do mais recente para o mais antigo.
  const termo = busca.trim().toLowerCase()
  const lista = expandido
    ? registros.filter((r) => !termo || `${r.nome} ${r.descricao ?? ''} ${r.categoria ?? ''}`.toLowerCase().includes(termo))
    : registros.slice(0, VISIVEIS)

  const alternar = () => {
    setExpandido(!expandido)
    setBusca('')
  }

  return (
    <>
      <div className="section-head">
        <h2>Atividade</h2>
        {expandido && <SearchField valor={busca} onChange={setBusca} placeholder="Buscar transações..." autoFocus />}
        {registros.length > 0 && <button type="button" className="text-link" aria-expanded={expandido} onClick={alternar}>{expandido ? 'Ver menos' : 'Ver tudo'}</button>}
      </div>
      <section className="card panel" aria-label="Movimentações">
        <table className="data-table">
          <thead><tr><th scope="col">Movimentação</th><th scope="col">Categoria</th><th scope="col">Valor</th></tr></thead>
          <tbody>
            {lista.length === 0 && <tr><td colSpan={3}>{carregando ? 'Carregando transações…' : 'Nenhuma transação encontrada.'}</td></tr>}
            {lista.map((r) => {
              const ganho = r.tipoRegistro === 'GANHO'
              return (
                <tr key={r.id}>
                  <td title={r.descricao || undefined}>
                    <div className="cell">
                      <Icon name={ganho ? 'up' : 'down'} size={18} />
                      <span><span className="visually-hidden">{ganho ? 'Receita: ' : 'Despesa: '}</span>{r.nome} <small className="transaction-date">{dataPt(r.data)}</small></span>
                    </div>
                  </td>
                  <td><div className="cell"><Icon name="tag" size={18} /><span>{r.categoria ?? 'Outros'}</span></div></td>
                  <td>{ganho ? '+' : '−'} <AnimatedNumber value={r.valor} /></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </section>
    </>
  )
}

export default RecentTransactions
