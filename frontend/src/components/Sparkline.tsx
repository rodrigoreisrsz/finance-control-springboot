const LARGURA = 44
const ALTURA = 16
const MARGEM = 2

/** Tendência dos últimos meses, sem eixos; os valores exatos estão no gráfico mensal. */
function Sparkline({ valores }: { valores: number[] }) {
  const menor = Math.min(...valores)
  const faixa = Math.max(...valores) - menor
  const pontos = valores.map((v, i) => ({
    x: MARGEM + (i / (valores.length - 1)) * (LARGURA - 2 * MARGEM),
    y: faixa === 0 ? ALTURA / 2 : ALTURA - MARGEM - ((v - menor) / faixa) * (ALTURA - 2 * MARGEM),
  }))
  const d = pontos.slice(1).reduce((path, p, i) => {
    const meio = (pontos[i].x + p.x) / 2
    return `${path} C ${meio} ${pontos[i].y}, ${meio} ${p.y}, ${p.x} ${p.y}`
  }, `M ${pontos[0].x} ${pontos[0].y}`)

  return <svg className="sparkline" width={LARGURA} height={ALTURA} viewBox={`0 0 ${LARGURA} ${ALTURA}`} aria-hidden="true"><path d={d} /></svg>
}

export default Sparkline
