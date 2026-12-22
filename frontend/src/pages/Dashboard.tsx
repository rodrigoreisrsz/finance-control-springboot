import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import Sidebar from '../components/Sidebar'
import SummaryCard from '../components/SummaryCard'
import MonthlyChart from '../components/MonthlyChart'
import GoalCard from '../components/GoalCard'
import RecentTransactions from '../components/RecentTransactions'
import AnimatedNumber from '../components/AnimatedNumber'
import Topbar from '../components/Topbar'
import ThemeToggle from '../components/ThemeToggle'
import { useTheme } from '../contexts/ThemeContext'
import { listarRegistros, type Registro } from '../services/registros'
import { buscarDashboard, type Dashboard as DashboardData } from '../services/financeiro'
import './Dashboard.css'

const INTERVALO_ATUALIZACAO_MS = 10_000

function Dashboard() {
  // O layout começa no tema claro; o botão permite alternar durante o uso.
  const location = useLocation()
  const { isDark, toggleTheme } = useTheme()
  const [animatedArrow, setAnimatedArrow] = useState<'income' | 'expense' | null>(null)
  const [search, setSearch] = useState('')
  const [registros, setRegistros] = useState<Registro[]>([])
  const [dados, setDados] = useState<DashboardData | null>(null)
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(true)

  const carregarDados = useCallback(async () => {
    setCarregando(true)
    setErro('')
    const [dashboardResult, registrosResult] = await Promise.allSettled([buscarDashboard(), listarRegistros()])
    if (dashboardResult.status === 'fulfilled') setDados(dashboardResult.value)
    else setErro(dashboardResult.reason instanceof Error ? dashboardResult.reason.message : 'Não foi possível carregar o resumo financeiro.')
    if (registrosResult.status === 'fulfilled') setRegistros(registrosResult.value)
    else setErro(registrosResult.reason instanceof Error ? registrosResult.reason.message : 'Não foi possível carregar os registros.')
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
        const [novosDados, novosRegistros] = await Promise.all([buscarDashboard(), listarRegistros()])
        if (!ativo) return
        setDados(novosDados)
        setRegistros(novosRegistros)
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

  // Todos os totais e percentuais vêm calculados da API.
  const resumo = dados?.resumo ?? { entradas: 0, despesas: 0, saldo: 0, guardado: 0, quantidadeCofres: 0, quantidadeRegistros: 0 }
  const distribuicao = dados?.distribuicao ?? { totalMovimentado: 0, percentualEntradas: 0, percentualDespesas: 0 }
  const cofres = dados?.cofres ?? []
  const dataHoje = dados?.hoje ? new Date(`${dados.hoje}T12:00:00`) : new Date()
  const hoje = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' }).format(dataHoje)

  return <div className={`dashboard-layout${isDark ? ' dark' : ''}`}>
    <Sidebar />
    <main className="dashboard-content" id="topo">
      <Topbar onSearch={setSearch} />
      <header className="dashboard-header page-stagger page-stagger-1">
        <div className="dashboard-welcome"><h1>Olá!</h1><p>Aqui está um resumo da sua vida financeira.</p></div>
        <div className="dashboard-header-actions"><ThemeToggle isDark={isDark} onToggle={toggleTheme} /><div className="dashboard-date"><span aria-hidden="true">▦</span> Hoje, {hoje}</div></div>
      </header>

      {erro && <div className="dashboard-alert" role="alert">{erro} <button onClick={() => void carregarDados()}>Tentar novamente</button></div>}
      {carregando && <p className="loading-message">Carregando seus dados financeiros…</p>}

      <section className="summary-grid" aria-label="Resumo financeiro">
        <SummaryCard title="Saldo atual" value={resumo.saldo} description="Entradas menos despesas" icon="▣" tone="green" entryOrder={1} />
        <SummaryCard title="Entradas" value={resumo.entradas} description="Total de ganhos cadastrados" icon="↑" tone="green" animation={animatedArrow === 'income' ? 'income' : undefined} entryOrder={2} />
        <SummaryCard title="Despesas" value={resumo.despesas} description="Total de gastos cadastrados" icon="↓" tone="red" animation={animatedArrow === 'expense' ? 'expense' : undefined} entryOrder={3} />
        <SummaryCard title="Cofres" value={resumo.guardado} description={`${resumo.quantidadeCofres} ${resumo.quantidadeCofres === 1 ? 'meta ativa' : 'metas ativas'}`} icon="◎" tone="green" entryOrder={4} />
      </section>

      <section className="dashboard-main-grid page-stagger page-stagger-3">
        <MonthlyChart meses={dados?.mensal ?? []} />
        <section className="goals-panel" id="cofres">
          <div className="section-heading"><div><h2>Cofres e metas</h2><p>Acompanhe o progresso dos seus objetivos</p></div><Link to="/cofres" className="text-link">Ver todos →</Link></div>
          {cofres.length ? <div className="goals-list">{cofres.slice(0, 3).map((cofre) => <GoalCard key={cofre.id} name={cofre.nome} current={cofre.valorAtual} target={cofre.meta} percentage={cofre.percentual} />)}</div> : <div className="empty-card">{carregando ? 'Carregando cofres…' : 'Você ainda não tem cofres cadastrados.'}</div>}
        </section>
        <aside className="habit-card">
          <div className="habit-illustration" aria-hidden="true">🌱</div>
          <h2>Pequenos hábitos<br />fazem grandes sonhos.</h2>
          <p>Organize suas finanças hoje e construa o futuro que você quer.</p>
          <Link to="/registros/novo" className="primary-action">Adicionar registro</Link>
        </aside>
      </section>

      <section className="dashboard-bottom-grid page-stagger page-stagger-4" id="transacoes">
        <RecentTransactions registros={registros} search={search} />
        <section className="distribution-card" id="distribuicao">
          <div className="section-heading"><div><h2>Distribuição financeira</h2><p>Proporção entre entradas e despesas</p></div></div>
          {distribuicao.totalMovimentado > 0 ? <div className="distribution-content">
            <div key={distribuicao.percentualEntradas} className="donut-chart chart-reveal" style={{ background: `conic-gradient(#16a34a 0 ${distribuicao.percentualEntradas}%, #ef4444 ${distribuicao.percentualEntradas}% 100%)` }}><div className="donut-hole"><strong><AnimatedNumber value={100} format="percent" /></strong><span>movimentado</span></div></div>
            <div className="distribution-legend"><div><i className="legend-dot income-dot"/><span>Entradas</span><strong><AnimatedNumber value={distribuicao.percentualEntradas} format="percent" /></strong></div><div><i className="legend-dot expense-dot" style={{ backgroundColor: '#ef4444' }}/><span>Despesas</span><strong><AnimatedNumber value={distribuicao.percentualDespesas} format="percent" /></strong></div></div>
          </div> : <div className="distribution-empty">Cadastre entradas e despesas para visualizar sua distribuição financeira.</div>}
        </section>
      </section>

      <section className="motivation-banner page-stagger page-stagger-4"><div className="banner-plant" aria-hidden="true">🌱</div><div><h2>Seus objetivos importam!</h2><p>Continue firme. Cada pequena conquista aproxima você dos seus sonhos.</p></div>      <Link to="/cofres" className="secondary-action">Ver cofres</Link><span className="banner-arrow" aria-hidden="true">›</span></section>    </main>
  </div>
}

export default Dashboard
