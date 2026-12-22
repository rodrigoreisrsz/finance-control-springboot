import { useEffect, useState } from 'react'
import { buscarStatusTelegram, desconectarTelegram, gerarLinkTelegram, type TelegramStatus } from '../services/telegram'

const mensagemDe = (error: unknown) => error instanceof Error ? error.message : 'Algo deu errado. Tente novamente.'

function TelegramCard() {
  const [status, setStatus] = useState<TelegramStatus | null>(null)
  const [link, setLink] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    let ativo = true
    const consultar = () => {
      buscarStatusTelegram().then((novo) => {
        if (!ativo) return
        setStatus(novo)
        setErro('')
        if (novo.vinculado) setLink('')
      }).catch((error: unknown) => { if (ativo) setErro(mensagemDe(error)) })
    }
    consultar()
    // Ao voltar do Telegram para o site, mostra a conexão recém-feita.
    window.addEventListener('focus', consultar)
    return () => {
      ativo = false
      window.removeEventListener('focus', consultar)
    }
  }, [])

  const executar = async (acao: () => Promise<void>) => {
    setOcupado(true)
    setErro('')
    try {
      await acao()
    } catch (error) {
      setErro(mensagemDe(error))
    } finally {
      setOcupado(false)
    }
  }

  const conectar = () => executar(async () => setLink((await gerarLinkTelegram()).url))
  const desconectar = () => executar(async () => {
    await desconectarTelegram()
    setStatus((atual) => atual && { ...atual, vinculado: false })
  })

  return (
    <section className="card">
      <div className="card-band"><h2>Telegram</h2></div>
      <div className="card-body">
      <p className="telegram-hint">Envie texto ou áudio ao bot. Ex.: “Gastei 20R$, sorvete, hoje”.</p>
      {erro && <div className="panel-alert error" role="alert">{erro}</div>}
      {!status ? !erro && <div className="empty-state">Consultando conexão…</div> : (
        <div className="profile-details telegram-status">
          <div className="profile-detail" aria-live="polite">
            <span>Situação</span>
            <strong>{status.vinculado ? 'Conectado' : status.disponivel ? 'Não conectado' : 'Bot não configurado no servidor'}</strong>
            {link && <span>O link vale por 10 minutos. No Telegram, toque em “Iniciar”.</span>}
          </div>
          {status.vinculado
            ? <button type="button" className="ghost-button" onClick={() => void desconectar()} disabled={ocupado}>Desconectar</button>
            : link
              ? <a className="primary-button" href={link} target="_blank" rel="noreferrer">Abrir no Telegram</a>
              : status.disponivel && <button type="button" className="ghost-button" onClick={() => void conectar()} disabled={ocupado}>{ocupado ? 'Gerando link…' : 'Conectar Telegram'}</button>}
        </div>
      )}
      </div>
    </section>
  )
}

export default TelegramCard
