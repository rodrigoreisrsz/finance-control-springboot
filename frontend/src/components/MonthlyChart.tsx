import { useEffect, useRef, useState } from 'react'
import type { MesResumo } from '../services/financeiro'
import './MonthlyChart.css'

type Props = { meses: MesResumo[]; titulo?: string }
type Ponto = MesResumo & { x: number; yEntradas: number; yDespesas: number }
type Serie = 'yEntradas' | 'yDespesas'

const ALTURA = 256
const TOPO = 14
const BASE = 218
const ESQUERDA = 42
/** Respiro para o primeiro e o último rótulo. */
const RECUO = 16
const DIVISOES = 3
const LARGURA_DICA = 140

const moeda = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const eixo = (v: number, topo: number) => (topo >= 1000 ? `${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}k` : v.toLocaleString('pt-BR', { maximumFractionDigits: 1 }))

/** Arredonda o topo do eixo para que as divisões caiam em valores redondos. */
function topoDoEixo(maior: number) {
  if (maior <= 0) return 3000
  const passo = maior / DIVISOES
  const potencia = 10 ** Math.floor(Math.log10(passo))
  const multiplo = [1, 2, 2.5, 5, 10].find((m) => m * potencia >= passo) ?? 10
  return multiplo * potencia * DIVISOES
}

/** Curva em ondas: fica plana nos picos e vales e nunca passa dos valores reais. */
function curva(pontos: Ponto[], serie: Serie) {
  if (pontos.length === 0) return ''
  const inclinacao = (i: number) => {
    const antes = pontos[i - 1]
    const atual = pontos[i]
    const depois = pontos[i + 1]
    if (!antes || !depois) return 0
    const chegada = (atual[serie] - antes[serie]) / (atual.x - antes.x)
    const saida = (depois[serie] - atual[serie]) / (depois.x - atual.x)
    return chegada * saida <= 0 ? 0 : (2 * chegada * saida) / (chegada + saida)
  }
  return pontos.slice(1).reduce((path, ponto, i) => {
    const anterior = pontos[i]
    const alca = (ponto.x - anterior.x) * 0.42
    const limitar = (y: number) => Math.min(Math.max(anterior[serie], ponto[serie]), Math.max(Math.min(anterior[serie], ponto[serie]), y))
    return `${path} C ${anterior.x + alca} ${limitar(anterior[serie] + inclinacao(i) * alca)}, ${ponto.x - alca} ${limitar(ponto[serie] - inclinacao(i + 1) * alca)}, ${ponto.x} ${ponto[serie]}`
  }, `M ${pontos[0].x} ${pontos[0][serie]}`)
}

function area(pontos: Ponto[], serie: Serie) {
  if (pontos.length === 0) return ''
  return `${curva(pontos, serie)} L ${pontos[pontos.length - 1].x} ${BASE} L ${pontos[0].x} ${BASE} Z`
}

/** Exibe os totais mensais calculados pela API; aqui só se converte valor em posição no gráfico. */
function MonthlyChart({ meses, titulo = 'Fluxo mensal' }: Props) {
  const areaRef = useRef<HTMLDivElement>(null)
  const [largura, setLargura] = useState(640)
  const [mesAtivo, setMesAtivo] = useState<string | null>(null)

  useEffect(() => {
    const elemento = areaRef.current
    if (!elemento) return
    const observer = new ResizeObserver(([entry]) => setLargura(Math.max(240, entry.contentRect.width)))
    observer.observe(elemento)
    return () => observer.disconnect()
  }, [])

  const maximo = topoDoEixo(Math.max(0, ...meses.flatMap((m) => [m.entradas, m.despesas])))
  const passoX = (largura - ESQUERDA - 2 * RECUO) / Math.max(meses.length - 1, 1)
  const y = (valor: number) => BASE - (valor / maximo) * (BASE - TOPO)
  const pontos: Ponto[] = meses.map((m, i) => ({ ...m, x: ESQUERDA + RECUO + passoX * i, yEntradas: y(m.entradas), yDespesas: y(m.despesas) }))
  // Sem interação, o destaque fica no mês mais recente.
  const marcado = pontos.find((p) => p.mes === mesAtivo) ?? pontos[pontos.length - 1]
  const nomeDoMes = marcado?.rotuloCompleto.split(' ')[0].toLocaleLowerCase('pt-BR')
  // A dica fica à esquerda do ponto e passa para a direita quando não cabe.
  const dicaX = marcado && (marcado.x - LARGURA_DICA - 16 >= 0 ? marcado.x - LARGURA_DICA - 16 : marcado.x + 16)

  return (
    <section className="card panel flow">
      <div className="card-band"><h2>{titulo}</h2></div>
      <div className="card-body">
        <div className="flow-plot" ref={areaRef} onMouseLeave={() => setMesAtivo(null)}>
          <svg width={largura} height={ALTURA} role="group" aria-label="Ganhos e gastos por mês">
            {Array.from({ length: DIVISOES + 1 }, (_, i) => maximo * (1 - i / DIVISOES)).map((valor) => (
              <g key={valor} className="flow-grid">
                <line x1={ESQUERDA} x2={largura} y1={y(valor)} y2={y(valor)} />
                <text x={0} y={y(valor) + 4}>{eixo(valor, maximo)}</text>
              </g>
            ))}
            <path d={area(pontos, 'yEntradas')} className="flow-area" />
            {marcado && <line className="flow-guide" x1={marcado.x} x2={marcado.x} y1={marcado.yEntradas} y2={BASE} />}
            <path d={curva(pontos, 'yEntradas')} className="flow-line ganhos" />
            <path d={curva(pontos, 'yDespesas')} className="flow-line gastos" />
            {marcado && <circle className="flow-point" cx={marcado.x} cy={marcado.yEntradas} r={6} />}
            {pontos.map((p) => (
              <g key={p.mes}>
                <text className="flow-month" x={p.x} y={BASE + 26} textAnchor="middle">{p.rotulo}</text>
                <rect
                  className="flow-hit"
                  x={p.x - passoX / 2} y={1} width={passoX} height={ALTURA - 2}
                  tabIndex={0} role="img"
                  aria-label={`${p.rotuloCompleto}. Ganhos: ${moeda(p.entradas)}. Gastos: ${moeda(p.despesas)}.`}
                  onMouseEnter={() => setMesAtivo(p.mes)}
                  onFocus={() => setMesAtivo(p.mes)}
                  onBlur={() => setMesAtivo(null)}
                  onClick={() => setMesAtivo(p.mes)}
                />
              </g>
            ))}
          </svg>
          {marcado && (
            <div className="flow-tooltip" aria-hidden="true" style={{ width: LARGURA_DICA, left: dicaX, top: marcado.yEntradas }}>
              <span>{marcado.rotulo}</span>: {moeda(marcado.entradas)}
            </div>
          )}
        </div>
        {marcado && (
          <div className="flow-footer">
            <p><strong>{moeda(marcado.entradas - marcado.despesas)}</strong> de saldo em {nomeDoMes}</p>
            <div className="flow-legend"><span className="ganhos"><i />Ganhos</span><span className="gastos"><i />Gastos: {moeda(marcado.despesas)}</span></div>
          </div>
        )}
      </div>
    </section>
  )
}

export default MonthlyChart
