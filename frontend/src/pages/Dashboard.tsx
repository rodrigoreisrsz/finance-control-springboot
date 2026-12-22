import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import Sidebar from '../components/Sidebar'
import SummaryCard from '../components/SummaryCard'
import MonthlyChart from '../components/MonthlyChart'
import GoalCard from '../components/GoalCard'
import RecentTransactions from '../components/RecentTransactions'
import AnimatedNumber from '../components/AnimatedNumber'
import Topbar from '../components/Topbar'
import CategoryDonut from '../components/CategoryDonut'
import { listarRegistros, type Registro } from '../services/registros'
import { buscarDashboard, buscarRelatorioMensal, type Dashboard as DashboardData, type RelatorioMensal } from '../services/financeiro'
import './Dashboard.css'

const INTERVALO_ATUALIZACAO_MS = 10_000

const moeda = (valor: number) => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

/** Variação em relação ao mês anterior; `subirEhBom` define a cor (despesa que sobe é ruim). */
function comparar(atual: number, anterior: number | undefined, subirEhBom: boolean): { description: string; trend?: 'good' | 'bad' } {
  if (!anterior) return { description: 'Sem mês anterior para comparar' }
  const variacao = Math.round(((atual - anterior) / anterior) * 100)
  if (variacao === 0) return { description: 'Igual ao mês anterior' }
  return {
    description: `${variacao > 0 ? '↑ +' : '↓ −'}${Math.abs(variacao)}% vs. mês anterior`,
    trend: variacao > 0 === subirEhBom ? 'good' : 'bad',
  }
}

function Dashboard() {
  const location = useLocation()
  const [animatedArrow, setAnimatedArrow] = useState<'income' | 'expense' | null>(null)
  const [search, setSearch] = useState(() => (location.state as { busca?: string } | null)?.busca ?? '')
  const [registros, setRegistros] = useState<Registro[]>([])
  const [dados, setDados] = useState<DashboardData | null>(null)
  const [relatorio, setRelatorio] = useState<RelatorioMensal | null>(null)
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(true)

  const carregarDados = useCallback(async () => {
    setCarregando(true)
    setErro('')
    const [dashboardResult, registrosResult, relatorioResult] = await Promise.allSettled([buscarDashboard(), listarRegistros(), buscarRelatorioMensal()])
    if (dashboardResult.status === 'fulfilled') setDados(dashboardResult.value)
    else setErro(dashboardResult.reason instanceof Error ? dashboardResult.reason.message : 'Não foi possível carregar o resumo financeiro.')
    if (registrosResult.status === 'fulfilled') setRegistros(registrosResult.value)
    else setErro(registrosResult.reason instanceof Error ? registrosResult.reason.message : 'Não foi possível carregar os registros.')
    if (relatorioResult.status === 'fulfilled') setRelatorio(relatorioResult.value)
    else setErro(relatorioResult.reason instanceof Error ? relatorioResult.reason.message : 'Não foi possível carregar as categorias.')
    setCarregando(false)
  }, [])

  useEffect(() => { void carregarDados() }, [carregarDados])

  // Traz os registros feitos fora do site (bot do Telegram) sem recarregar a página.
  useEffect(() => {
    let ativo = true
    let buscando = false
    const atualizar = async () => {
      if (buscando || document.hidden || !sessionStorage.getItem('jwt')) return
      buscando = true
      try {
        const [novosDados, novosRegistros, novoRelatorio] = await Promise.all([buscarDashboard(), listarRegistros(), buscarRelatorioMensal()])
        if (!ativo) return
        setDados(novosDados)
        setRegistros(novosRegistros)
        setRelatorio(novoRelatorio)
        setErro('')
      } catch {
        // Falha passageira: mantém os dados na tela e tenta de novo no próximo ciclo.
      } finally {
        buscando = false
      }
    }
    const intervalo = window.setInterval(() => void atualizar(), INTERVALO_ATUALIZACAO_MS)
    const aoVoltar = () => void atualizar()
    document.addEventListener('visibilitychange', aoVoltar)
    return () => {
      ativo = false
      window.clearInterval(intervalo)
      document.removeEventListener('visibilitychange', aoVoltar)
    }
  }, [])

  useEffect(() => {
    const tipoAdicionado = (location.state as { registroAdicionado?: string } | null)?.registroAdicionado
    if (tipoAdicionado !== 'GANHO' && tipoAdicionado !== 'GASTO') return

    setAnimatedArrow(tipoAdicionado === 'GANHO' ? 'income' : 'expense')
    const timeout = window.setTimeout(() => setAnimatedArrow(null), 950)
    return () => window.clearTimeout(timeout)
  }, [location.state])

  // Os totais vêm calculados da API; aqui só se comparam os dois últimos meses da série.
  const meses = dados?.mensal ?? []
  const mesAtual = meses[meses.length - 1]
  const mesAnterior = meses[meses.length - 2]
  const receitasMes = mesAtual?.entradas ?? 0
  const despesasMes = mesAtual?.despesas ?? 0
  const saldoMes = receitasMes - despesasMes
  const percentualGasto = receitasMes > 0 ? Math.round((despesasMes / receitasMes) * 100) : null
  const cofres = dados?.cofres ?? []

  return <div className="dashboard-layout">
    <Sidebar />
    <main className="dashboard-content" id="topo">
      <Topbar onSearch={setSearch} initialSearch={search} />
      <h1 className="visually-hidden">Dashboard</h1>

      {erro && <div className="panel-alert error dashboard-alert" role="alert">{erro} <button type="button" onClick={() => void carregarDados()}>Tentar novamente</button></div>}

      <section className="dashboard-stats" aria-label="Resumo financeiro" aria-busy={carregando}>
        <SummaryCard title="Saldo atual" value={dados?.resumo.saldo ?? 0} description={dados ? `${saldoMes < 0 ? '−' : '+'} ${moeda(Math.abs(saldoMes))} neste mês` : 'Carregando…'} trend={dados && saldoMes !== 0 ? (saldoMes > 0 ? 'good' : 'bad') : undefined} icon="wallet" tone="blue" entryOrder={1} />
        <SummaryCard title="Receitas do mês" value={receitasMes} {...comparar(receitasMes, mesAnterior?.entradas, true)} icon="up" tone="green" animation={animatedArrow === 'income' ? 'income' : undefined} entryOrder={2} />
        <SummaryCard title="Despesas do mês" value={despesasMes} {...comparar(despesasMes, mesAnterior?.despesas, false)} icon="down" tone="red" animation={animatedArrow === 'expense' ? 'expense' : undefined} entryOrder={3} />
      </section>

      <section className="dashboard-main page-stagger page-stagger-3">
        <MonthlyChart meses={meses} />
        <section className="panel budget">
          <div className="panel-heading"><h2>Seu orçamento</h2></div>
          <div className="budget-body">
            <div className="budget-ring">
              <svg viewBox="0 0 120 120" aria-hidden="true">
                <circle cx="60" cy="60" r="51" className="budget-ring-track" />
                {percentualGasto !== null && percentualGasto > 0 && <circle cx="60" cy="60" r="51" pathLength="100" className={`budget-ring-value${percentualGasto > 100 ? ' excedido' : ''}`} strokeDasharray={`${Math.min(percentualGasto, 100)} 100`} />}
              </svg>
              <div><strong>{percentualGasto === null ? '—' : <AnimatedNumber value={percentualGasto} format="percent" />}</strong><span>Utilizado</span></div>
            </div>
            <p><strong><AnimatedNumber value={despesasMes} /></strong> / <AnimatedNumber value={receitasMes} /></p>
            <small>{percentualGasto === null ? 'Sem receitas neste mês' : 'Despesas sobre as receitas do mês'}</small>
          </div>
        </section>
      </section>

      <section className="dashboard-bottom page-stagger page-stagger-4">
        <section className="panel">
          <div className="panel-heading"><h2>Categorias</h2><Link to="/relatorios" className="text-link">Relatório →</Link></div>
          {relatorio?.categorias.length ? <CategoryDonut categorias={relatorio.categorias} /> : <p className="empty-state">{carregando ? 'Carregando categorias…' : 'Nenhuma despesa neste mês.'}</p>}
        </section>
        <RecentTransactions registros={registros} search={search} carregando={carregando} />
        <section className="panel goals">
          <div className="panel-heading"><h2>Metas</h2><Link to="/cofres" className="text-link">Ver todas →</Link></div>
          {cofres.length ? <>
            <div className="goals-list">{cofres.slice(0, 3).map((cofre) => <GoalCard key={cofre.id} name={cofre.nome} current={cofre.valorAtual} target={cofre.meta} percentage={cofre.percentual} />)}</div>
            <p className="goals-total">Total guardado <strong><AnimatedNumber value={dados?.resumo.guardado ?? 0} /></strong></p>
          </> : <p className="empty-state">{carregando ? 'Carregando metas…' : 'Você ainda não tem metas cadastradas.'}</p>}
        </section>
      </section>
    </main>
  </div>
}

export default Dashboard
