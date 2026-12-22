import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Sidebar from '../components/Sidebar'
import Icon from '../components/Icon'
import Topbar from '../components/Topbar'
import { criarRegistro, type TipoRegistro } from '../services/registros'
import './NewRegistro.css'

function NewRegistro() {
  const navigate = useNavigate()
  const [tipo, setTipo] = useState<TipoRegistro>('GANHO')
  const [nome, setNome] = useState('')
  const [valor, setValor] = useState('')
  const [data, setData] = useState(() => new Date().toLocaleDateString('en-CA'))
  const [descricao, setDescricao] = useState('')
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [sucesso, setSucesso] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErro('')
    setSucesso(false)

    // Conversão e validação do valor ficam na API, que aceita "1.234,56".
    if (!nome.trim()) {
      setErro('Digite um nome para identificar este registro.')
      return
    }
    if (!valor.trim()) {
      setErro('Informe o valor do registro.')
      return
    }
    if (!data) {
      setErro('Escolha a data do registro.')
      return
    }

    setSalvando(true)
    try {
      await criarRegistro({
        nome: nome.trim(),
        valor: valor.trim(),
        data,
        descricao: descricao.trim(),
        tipoRegistro: tipo,
      })
      setSucesso(true)
      window.setTimeout(() => navigate('/dashboard', { state: { registroAdicionado: tipo } }), 650)
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Não foi possível salvar o registro.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="dashboard-content">
        <Topbar titulo="Novo registro" />

        <div className="canvas">
          <div className="split">
            <section className="card">
              <div className="card-band"><h2>Dados do registro</h2></div>
              <form className="card-body form-grid" onSubmit={handleSubmit}>
                <div className="registro-type" role="group" aria-label="Tipo de registro">
                  <button type="button" aria-pressed={tipo === 'GANHO'} onClick={() => setTipo('GANHO')}><Icon name="up" size={16} /> Entrada</button>
                  <button type="button" aria-pressed={tipo === 'GASTO'} onClick={() => setTipo('GASTO')}><Icon name="down" size={16} /> Despesa</button>
                </div>

                <label className="field">
                  Valor (R$)
                  <input className="input registro-amount" inputMode="decimal" autoComplete="off" value={valor} onChange={(event) => setValor(event.target.value.replace(/[^0-9.,]/g, ''))} placeholder="0,00" required />
                </label>

                <div className="registro-form-row">
                  <label className="field">
                    Nome
                    <input className="input" value={nome} onChange={(event) => setNome(event.target.value)} placeholder={tipo === 'GANHO' ? 'Ex.: Salário' : 'Ex.: Mercado'} maxLength={100} required />
                  </label>
                  <label className="field">
                    Data
                    <input className="input" type="date" value={data} onChange={(event) => setData(event.target.value)} required />
                  </label>
                </div>

                <label className="field">
                  Descrição (opcional)
                  <textarea className="input" value={descricao} onChange={(event) => setDescricao(event.target.value)} rows={3} maxLength={300} />
                </label>

                {erro && <div className="panel-alert error" role="alert">{erro}</div>}
                {sucesso && <div className="panel-alert" role="status">Registro salvo.</div>}

                <div className="registro-actions">
                  <Link to="/dashboard" className="ghost-button">Cancelar</Link>
                  <button className="primary-button" type="submit" disabled={salvando || sucesso}>
                    {salvando ? 'Salvando...' : sucesso ? 'Salvo' : 'Salvar'}
                  </button>
                </div>
              </form>
            </section>

            <aside className="card" aria-label="Prévia do registro">
              <div className="card-band"><h2>Prévia</h2></div>
              <div className="card-body registro-preview">
                <p>{nome.trim() || (tipo === 'GANHO' ? 'Entrada' : 'Despesa')}</p>
                <p className={`preview-amount ${tipo === 'GASTO' ? 'bad' : 'good'}`}>{tipo === 'GASTO' ? '−' : '+'} R$ {valor.trim() || '0,00'}</p>
                <dl>
                  <div><dt>Data</dt><dd>{data ? new Date(`${data}T12:00:00`).toLocaleDateString('pt-BR') : 'Não definida'}</dd></div>
                  <div><dt>Tipo</dt><dd>{tipo === 'GANHO' ? 'Entrada' : 'Despesa'}</dd></div>
                </dl>
              </div>
            </aside>
          </div>
        </div>
      </main>
    </div>
  )
}

export default NewRegistro
