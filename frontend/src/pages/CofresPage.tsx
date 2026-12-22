import { useEffect, useMemo, useState, type FormEvent } from 'react'
import Sidebar from '../components/Sidebar'
import Modal from '../components/Modal'
import Topbar from '../components/Topbar'
import SummaryCard from '../components/SummaryCard'
import AnimatedNumber from '../components/AnimatedNumber'
import {
  buscarResumoCofres,
  criarAporte,
  criarCofre,
  editarCofre,
  excluirCofre,
  listarAportesDoCofre,
  listarCofres,
  type Aporte,
  type Cofre,
  type ResumoCofres,
} from '../services/cofres'
import './CofresPage.css'

// Data local (não UTC): depois das 21h no Brasil, toISOString() já seria o dia seguinte.
const hojeLocal = () => new Date().toLocaleDateString('en-CA')

const valorParaInput = (valor: number) => valor.toFixed(2).replace('.', ',')

const formatarData = (data: string | null | undefined) => {
  if (!data) return 'Data indisponível'
  const [ano, mes, dia] = data.split('-')
  if (!ano || !mes || !dia) return data
  return `${dia}/${mes}/${ano}`
}

function CofresPage() {
  const [cofres, setCofres] = useState<Cofre[]>([])
  const [resumo, setResumo] = useState<ResumoCofres>({ quantidade: 0, totalGuardado: 0, totalMeta: 0, progressoGeral: 0 })
  const [search, setSearch] = useState('')
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [feedback, setFeedback] = useState('')

  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showAporteModal, setShowAporteModal] = useState(false)
  const [showHistoryModal, setShowHistoryModal] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [selectedCofre, setSelectedCofre] = useState<Cofre | null>(null)
  const [historicoAportes, setHistoricoAportes] = useState<Aporte[]>([])
  const [carregandoHistorico, setCarregandoHistorico] = useState(false)

  const [nome, setNome] = useState('')
  const [meta, setMeta] = useState('')
  const [deposito, setDeposito] = useState('')
  const [valorAporte, setValorAporte] = useState('')
  const [dataAporte, setDataAporte] = useState(hojeLocal)
  const [salvando, setSalvando] = useState(false)

  const carregarCofres = async () => {
    setCarregando(true)
    setErro('')
    try {
      const [dados, resumoDados] = await Promise.all([listarCofres(), buscarResumoCofres()])
      setCofres(dados)
      setResumo(resumoDados)
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Não foi possível carregar os cofres.')
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => {
    void carregarCofres()
  }, [])

  const filteredCofres = useMemo(() => {
    const termo = search.trim().toLowerCase()
    if (!termo) return cofres
    return cofres.filter((cofre) => cofre.nome.toLowerCase().includes(termo))
  }, [cofres, search])

  // Totais e progresso calculados pela API.
  const { totalGuardado, totalMeta, progressoGeral } = resumo

  const abrirFormularioCriacao = () => {
    setErro('')
    setEditingId(null)
    setNome('')
    setMeta('')
    setDeposito('')
    setShowCreateModal(true)
  }

  const abrirFormularioEdicao = (cofre: Cofre) => {
    setErro('')
    setEditingId(cofre.id)
    setNome(cofre.nome)
    setMeta(valorParaInput(cofre.meta))
    setDeposito('')
    setShowCreateModal(true)
  }

  const fecharModalCriacao = () => {
    setErro('')
    setShowCreateModal(false)
    setEditingId(null)
    setNome('')
    setMeta('')
    setDeposito('')
  }

  const abrirModalAporte = (cofre: Cofre) => {
    setErro('')
    setSelectedCofre(cofre)
    setValorAporte('')
    setDataAporte(hojeLocal())
    setShowAporteModal(true)
  }

  const fecharModalAporte = () => {
    setErro('')
    setShowAporteModal(false)
    setSelectedCofre(null)
    setValorAporte('')
  }

  const abrirModalHistorico = async (cofre: Cofre) => {
    setErro('')
    setSelectedCofre(cofre)
    setShowHistoryModal(true)
    setCarregandoHistorico(true)

    try {
      setHistoricoAportes(await listarAportesDoCofre(cofre.id))
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Não foi possível carregar o histórico do cofre.')
      setHistoricoAportes([])
    } finally {
      setCarregandoHistorico(false)
    }
  }

  const fecharModalHistorico = () => {
    setErro('')
    setShowHistoryModal(false)
    setSelectedCofre(null)
    setHistoricoAportes([])
  }

  const salvarCofre = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setErro('')
    setFeedback('')

    // Conversão e validação dos valores ficam na API, que aceita "1.234,56".
    const nomeLimpo = nome.trim()
    if (!nomeLimpo) {
      setErro('Informe um nome para o cofre.')
      return
    }

    if (!meta.trim()) {
      setErro('Informe a meta do cofre.')
      return
    }

    setSalvando(true)

    try {
      if (editingId !== null) {
        await editarCofre(editingId, { nome: nomeLimpo, meta: meta.trim() })
        setFeedback('Cofre atualizado com sucesso!')
      } else {
        await criarCofre({ nome: nomeLimpo, meta: meta.trim(), deposito: deposito.trim() || undefined })
        setFeedback('Cofre criado com sucesso!')
      }
      fecharModalCriacao()
      await carregarCofres()
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Não foi possível salvar o cofre.')
    } finally {
      setSalvando(false)
    }
  }

  const salvarAporte = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedCofre) return

    if (!valorAporte.trim()) {
      setErro('Informe o valor do aporte.')
      return
    }

    if (!dataAporte) {
      setErro('Informe a data do aporte.')
      return
    }

    setSalvando(true)
    setErro('')
    setFeedback('')

    try {
      await criarAporte({ cofreId: selectedCofre.id, valor: valorAporte.trim(), data: dataAporte })
      setFeedback('Aporte registrado com sucesso!')
      fecharModalAporte()
      await carregarCofres()
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Não foi possível registrar o aporte.')
    } finally {
      setSalvando(false)
    }
  }

  const deletarCofre = async (cofre: Cofre) => {
    const confirmou = window.confirm(`Deseja excluir o cofre "${cofre.nome}"?`)
    if (!confirmou) return

    setErro('')
    setFeedback('')

    try {
      await excluirCofre(cofre.id)
      setFeedback('Cofre excluído com sucesso!')
      await carregarCofres()
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Não foi possível excluir o cofre.')
    }
  }

  const modalAberto = showCreateModal || showAporteModal || showHistoryModal
  // O diálogo cobre a página, então o erro aparece dentro dele quando está aberto.
  const alertaErro = erro && <div className="panel-alert error" role="alert">{erro}</div>

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="dashboard-content">
        <Topbar titulo="Metas" busca={{ valor: search, onChange: setSearch, placeholder: 'Buscar metas...' }} />

        <div className="canvas">
          {!modalAberto && alertaErro}
          {feedback && <div className="panel-alert" role="status">{feedback}</div>}

          <section className="kpis kpis-3" aria-label="Resumo dos cofres">
            <SummaryCard solid icon="piggy" title="Total guardado" value={carregando ? null : totalGuardado} note={`de ${totalMeta.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`} />
            <SummaryCard title="Progresso geral" value={carregando ? null : Math.round(progressoGeral)} format="percent" />
            <SummaryCard title="Cofres ativos" value={carregando ? null : resumo.quantidade} format="integer" />
          </section>

          <section className="card">
            <div className="card-band"><h2>Seus cofres</h2><button type="button" className="primary-button" onClick={abrirFormularioCriacao}>Criar cofre</button></div>
            <div className="card-body">
              {carregando ? (
                <p className="empty-state">Carregando cofres…</p>
              ) : filteredCofres.length === 0 ? (
                <p className="empty-state">{search.trim() ? 'Nenhum cofre encontrado.' : 'Nenhum cofre criado.'}</p>
              ) : (
                <ul className="cofres-list">
                  {filteredCofres.map((cofre) => (
                    <li key={cofre.id}>
                      <div className="cofre-name">
                        <h3>{cofre.nome}</h3>
                        <p>{cofre.metaAlcancada ? <span className="good">Meta alcançada</span> : <>Faltam <AnimatedNumber value={cofre.restante} /></>}</p>
                      </div>
                      <div className="cofre-progress">
                        <div className="progress-track" role="progressbar" aria-label={`Progresso do cofre ${cofre.nome}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(cofre.percentual)}>
                          {cofre.percentual > 0 && <div className={`progress-fill${cofre.metaAlcancada ? ' done' : ''}`} style={{ width: `${Math.min(cofre.percentual, 100)}%` }} />}
                        </div>
                        <span>{Math.round(cofre.percentual)}%</span>
                      </div>
                      <div className="cofre-values">
                        <strong><AnimatedNumber value={cofre.valorAtual} /></strong>
                        <p>de <AnimatedNumber value={cofre.meta} /></p>
                      </div>
                      <div className="cofre-actions" role="group" aria-label={`Ações do cofre ${cofre.nome}`}>
                        <button type="button" className="ghost-button" onClick={() => abrirModalAporte(cofre)}>Adicionar aporte</button>
                        <button type="button" className="text-link" onClick={() => abrirModalHistorico(cofre)}>Histórico</button>
                        <button type="button" className="text-link" onClick={() => abrirFormularioEdicao(cofre)}>Editar</button>
                        <button type="button" className="text-link danger" onClick={() => deletarCofre(cofre)}>Excluir</button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>
      </main>

      {showCreateModal && (
        <Modal titulo={editingId !== null ? 'Editar cofre' : 'Novo cofre'} onClose={fecharModalCriacao}>
          <form className="form-grid" onSubmit={salvarCofre}>
            {alertaErro}
            <label className="field">
              Nome do cofre
              <input className="input" value={nome} onChange={(event) => setNome(event.target.value)} placeholder="Ex.: Reserva de emergência" maxLength={80} required />
            </label>

            <label className="field">
              Meta (R$)
              <input className="input" value={meta} onChange={(event) => setMeta(event.target.value.replace(/[^0-9.,]/g, ''))} placeholder="5000,00" inputMode="decimal" required />
            </label>

            {/* A edição não altera o depósito; para somar valores existe o aporte. */}
            {editingId === null && (
              <label className="field">
                <span>Depósito inicial <small>(opcional)</small></span>
                <input className="input" value={deposito} onChange={(event) => setDeposito(event.target.value.replace(/[^0-9.,]/g, ''))} placeholder="250,00" inputMode="decimal" />
              </label>
            )}

            <div className="modal-actions">
              <button type="button" className="ghost-button" onClick={fecharModalCriacao}>Cancelar</button>
              <button type="submit" className="primary-button" disabled={salvando}>
                {salvando ? 'Salvando...' : editingId !== null ? 'Salvar alterações' : 'Criar cofre'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {showAporteModal && selectedCofre && (
        <Modal titulo={`Aporte: ${selectedCofre.nome}`} onClose={fecharModalAporte}>
          <form className="form-grid" onSubmit={salvarAporte}>
            {alertaErro}
            <label className="field">
              Valor do aporte (R$)
              <input className="input" value={valorAporte} onChange={(event) => setValorAporte(event.target.value.replace(/[^0-9.,]/g, ''))} placeholder="250,00" inputMode="decimal" required />
            </label>

            <label className="field">
              Data do aporte
              <input className="input" type="date" value={dataAporte} onChange={(event) => setDataAporte(event.target.value)} required />
            </label>

            <div className="modal-actions">
              <button type="button" className="ghost-button" onClick={fecharModalAporte}>Cancelar</button>
              <button type="submit" className="primary-button" disabled={salvando}>
                {salvando ? 'Salvando...' : 'Adicionar aporte'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {showHistoryModal && selectedCofre && (
        <Modal titulo={`Histórico: ${selectedCofre.nome}`} onClose={fecharModalHistorico}>
          {alertaErro}
          <p className="history-total"><strong><AnimatedNumber value={selectedCofre.valorAtual} /></strong> de <AnimatedNumber value={selectedCofre.meta} /></p>

          {carregandoHistorico ? (
            <p className="empty-state">Carregando histórico…</p>
          ) : historicoAportes.length === 0 ? (
            !erro && <p className="empty-state">Nenhum aporte registrado para este cofre.</p>
          ) : (
            <ul className="history-list" aria-label="Aportes, do mais recente para o mais antigo">
              {historicoAportes.map((aporte) => (
                <li key={aporte.id}>
                  <span>{formatarData(aporte.data)}</span>
                  <strong>+ <AnimatedNumber value={aporte.valor} /></strong>
                </li>
              ))}
            </ul>
          )}

          <div className="modal-actions">
            <button type="button" className="ghost-button" onClick={fecharModalHistorico}>Fechar</button>
          </div>
        </Modal>
      )}
    </div>
  )
}

export default CofresPage
