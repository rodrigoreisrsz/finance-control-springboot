import { useEffect, useRef, useState } from 'react'
import type { MesResumo } from '../services/financeiro'
import './MonthlyChart.css'

type Props = { meses: MesResumo[]; titulo?: string }
type Ponto = MesResumo & { x: number; yEntradas: number; yDespesas: number }
type Serie = 'yEntradas' | 'yDespesas'

const ALTURA = 268
const TOPO = 34
const BASE = 226
const ESQUERDA = 58
const MARGEM_DIREITA = 2
/** Respiro entre a moldura e o primeiro e o último mês. */
const RECUO = 22
const DIVISOES = 5

const moeda = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const eixo = (v: number) => (v >= 1000 ? `R$ ${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}k` : `R$ ${v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}`)

/** Arredonda o topo do eixo para que as divisões caiam em valores redondos. */
function topoDoEixo(maior: number) {
  if (maior <= 0) return 1000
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
function MonthlyChart({ meses, titulo = 'Seu fluxo financeiro' }: Props) {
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
  const direita = largura - MARGEM_DIREITA
  const passoX = (direita - ESQUERDA - 2 * RECUO) / Math.max(meses.length - 1, 1)
  const y = (valor: number) => BASE - (valor / maximo) * (BASE - TOPO)
  const pontos: Ponto[] = meses.map((m, i) => ({ ...m, x: ESQUERDA + RECUO + passoX * i, yEntradas: y(m.entradas), yDespesas: y(m.despesas) }))
  // Sem interação, o destaque fica no mês mais recente.
  const destaque = pontos.find((p) => p.mes === mesAtivo) ?? pontos[pontos.length - 1]
  const detalhado = destaque !== undefined && destaque.mes === mesAtivo
  const meiaDica = detalhado ? 84 : 46

  return (
    <section className="panel flow-chart">
      <div className="panel-heading">
        <h2>{titulo}</h2>
        <div className="flow-legend"><span><i className="serie-receitas" /> Receitas</span><span><i className="serie-despesas" /> Despesas</span></div>
      </div>
      <div className="flow-plot" ref={areaRef} onMouseLeave={() => setMesAtivo(null)}>
        <svg width={largura} height={ALTURA} role="group" aria-label="Receitas e despesas por mês">
          <defs>
            <linearGradient id="flow-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--flow-end)" stopOpacity=".55" />
              <stop offset="100%" stopColor="var(--flow-end)" stopOpacity=".03" />
            </linearGradient>
            {/* Em pixels: uma linha reta não tem altura para o gradiente relativo. */}
            <linearGradient id="flow-stroke" gradientUnits="userSpaceOnUse" x1={ESQUERDA} y1="0" x2={direita} y2="0">
              <stop offset="0%" stopColor="var(--flow-start)" />
              <stop offset="100%" stopColor="var(--flow-end)" />
            </linearGradient>
          </defs>
          {Array.from({ length: DIVISOES + 1 }, (_, i) => maximo * (1 - i / DIVISOES)).map((valor) => (
            <g key={valor} className="flow-grid">
              <line x1={ESQUERDA} x2={direita} y1={y(valor)} y2={y(valor)} />
              <text x={0} y={y(valor) + 4}>{eixo(valor)}</text>
            </g>
          ))}
          <path className="flow-axis" d={`M ${ESQUERDA} ${TOPO} V ${BASE}`} />
          <g key={meses.map((m) => `${m.mes}:${m.entradas}:${m.despesas}`).join('|')} className="flow-series">
            <path d={area(pontos, 'yEntradas')} fill="url(#flow-fill)" />
            <path d={curva(pontos, 'yDespesas')} className="flow-line despesas" />
            <path d={curva(pontos, 'yEntradas')} className="flow-line receitas" />
            {pontos.map((p) => (
              <g key={p.mes}>
                <circle className="flow-point despesas" cx={p.x} cy={p.yDespesas} r={3.5} />
                <circle className="flow-point receitas" cx={p.x} cy={p.yEntradas} r={5} />
              </g>
            ))}
          </g>
          {destaque && (
            <g>
              <line className="flow-cursor" x1={destaque.x} x2={destaque.x} y1={Math.min(destaque.yEntradas, destaque.yDespesas)} y2={BASE} />
              <rect className="flow-month-active" x={destaque.x - 21} y={BASE + 11} width={42} height={24} rx={8} />
              <circle className="flow-point despesas" cx={destaque.x} cy={destaque.yDespesas} r={5} />
              <circle className="flow-point receitas" cx={destaque.x} cy={destaque.yEntradas} r={6.5} />
            </g>
          )}
          {pontos.map((p) => (
            <g key={p.mes}>
              <text className={`flow-month${p === destaque ? ' active' : ''}`} x={p.x} y={BASE + 27} textAnchor="middle">{p.rotulo}</text>
              <rect
                className="flow-hit"
                x={p.x - passoX / 2} y={0} width={passoX} height={ALTURA}
                tabIndex={0} role="img"
                aria-label={`${p.rotuloCompleto}. Receitas: ${moeda(p.entradas)}. Despesas: ${moeda(p.despesas)}.`}
                onMouseEnter={() => setMesAtivo(p.mes)}
                onFocus={() => setMesAtivo(p.mes)}
                onBlur={() => setMesAtivo(null)}
                onClick={() => setMesAtivo(p.mes)}
              />
            </g>
          ))}
        </svg>
        {destaque && (
          <div
            className={`flow-tooltip${detalhado ? ' detalhado' : ''}`}
            aria-hidden="true"
            style={{
              left: Math.min(largura - meiaDica, Math.max(meiaDica, destaque.x)),
              top: Math.max(detalhado ? 76 : 28, Math.min(destaque.yEntradas, detalhado ? destaque.yDespesas : Infinity) - 10),
            }}
          >
            {detalhado ? (
              <>
                <strong>{destaque.rotuloCompleto}</strong>
                <span><i className="serie-receitas" /> Receitas <b>{moeda(destaque.entradas)}</b></span>
                <span><i className="serie-despesas" /> Despesas <b>{moeda(destaque.despesas)}</b></span>
              </>
            ) : moeda(destaque.entradas)}
          </div>
        )}
      </div>
    </section>
  )
}

export default MonthlyChart
