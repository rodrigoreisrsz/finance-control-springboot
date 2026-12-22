import type { CSSProperties } from 'react'
import AnimatedNumber from './AnimatedNumber'
import Icon, { type IconName } from './Icon'
import Sparkline from './Sparkline'
import './SummaryCard.css'

type SummaryCardProps = {
  title: string
  /** null quando não há valor ou enquanto os dados não chegam. */
  value: number | null
  format?: 'currency' | 'percent' | 'integer'
  note?: string
  /** Verde: favorável. Vermelho: desfavorável. */
  trend?: 'good' | 'bad'
  icon?: IconName
  /** Cartão verde, para o valor principal da página. */
  solid?: boolean
  /** Valores dos últimos meses, desenhados como uma linha pequena. */
  serie?: number[]
  /** Move a nota após adicionar uma transação. */
  highlight?: boolean
}

function SummaryCard({ title, value, format = 'currency', note, trend, icon, solid, serie, highlight }: SummaryCardProps) {
  const inteiro = value === null || Number.isInteger(value)
  // Centavos só aparecem quando existem.
  const decimals = format === 'integer' || inteiro ? 0 : format === 'currency' ? 2 : 1
  // Quantidade de caracteres do valor: números longos diminuem até caber em uma linha.
  const tamanho = format === 'currency' ? (value ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: decimals, maximumFractionDigits: decimals }).length : 6

  return (
    <section className={`card kpi${solid ? ' panel' : ''}${highlight ? ' highlight' : ''}`}>
      <h2>{icon && <Icon name={icon} size={18} />}{title}</h2>
      <div className="kpi-row">
        <p className="kpi-value" style={{ '--tamanho': tamanho } as CSSProperties}>{value === null ? '—' : <AnimatedNumber value={value} format={format} decimals={decimals} />}</p>
        {serie && serie.length > 1 && <Sparkline valores={serie} />}
      </div>
      <p className={`kpi-note ${trend ?? ''}`}>{note ?? '\u00a0'}</p>
    </section>
  )
}

export default SummaryCard
