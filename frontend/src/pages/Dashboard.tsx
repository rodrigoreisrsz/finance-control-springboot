import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import Sidebar from '../components/Sidebar'
import SummaryCard from '../components/SummaryCard'
import MonthlyChart from '../components/MonthlyChart'
import RecentTransactions from '../components/RecentTransactions'
import Icon from '../components/Icon'
import Topbar from '../components/Topbar'
import { listarRegistros, type Registro } from '../services/registros'
import { buscarDashboard, buscarRelatorioMensal, type Dashboard as DashboardData, type RelatorioMensal } from '../services/financeiro'
import './Dashboard.css'

const INTERVALO_ATUALIZACAO_MS = 10_000

function Dashboard() {
  const location = useLocation()
  const [animatedArrow, setAnimatedArrow] = useState<'income' | 'expense' | null>(null)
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

  // Totais, série mensal e categorias vêm calculados da API.
  const meses = dados?.mensal ?? []
  const mesAtual = meses[meses.length - 1]
  const noMes = mesAtual && `Em ${mesAtual.rotuloCompleto.split(' ')[0].toLocaleLowerCase('pt-BR')}`
  const categorias = relatorio?.categorias ?? []

  return <div className="dashboard-layout">
    <Sidebar />
    <main className="dashboard-content">
      <Topbar titulo="Resumo"><Link to="/relatorios" className="text-link">Ver relatórios</Link></Topbar>

      <div className="canvas">
        {erro && <div className="panel-alert error dashboard-alert" role="alert">{erro} <button type="button" className="text-link" onClick={() => void carregarDados()}>Tentar novamente</button></div>}

        <section className="kpis kpis-3" aria-label="Resumo financeiro">
          <SummaryCard solid icon="wallet" title="Saldo" value={dados?.resumo.saldo ?? null} note="Atual" serie={meses.map((m) => m.entradas - m.despesas)} />
          <SummaryCard icon="trendUp" title="Receitas" value={mesAtual?.entradas ?? null} note={noMes} serie={meses.map((m) => m.entradas)} highlight={animatedArrow === 'income'} />
          <SummaryCard icon="trendDown" title="Despesas" value={mesAtual?.despesas ?? null} note={noMes} serie={meses.map((m) => m.despesas)} highlight={animatedArrow === 'expense'} />
        </section>

        <MonthlyChart meses={meses} />

        <RecentTransactions registros={registros} carregando={carregando} />

        <table className="data-table" aria-label="Despesas do mês por categoria">
          <thead><tr><th scope="col">Categoria</th><th scope="col">Participação</th><th scope="col">Situação</th></tr></thead>
          <tbody>
            {categorias.length === 0 && <tr><td colSpan={3}>{carregando ? 'Carregando categorias…' : 'Nenhuma despesa neste mês.'}</td></tr>}
            {categorias.map(({ categoria, percentual }) => (
              <tr key={categoria}>
                <td><div className="cell"><Icon name="tag" size={18} /><span>{categoria}</span></div></td>
                <td>{percentual.toLocaleString('pt-BR')}%</td>
                {/* O app ainda não tem limite por categoria. */}
                <td>Sem limite definido</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  </div>
}

export default Dashboard
