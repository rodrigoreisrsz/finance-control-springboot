import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTheme } from '../contexts/ThemeContext'
import { useAccountName } from '../hooks/useAccountName'
import { getCurrentProfilePhoto, subscribeToProfilePhoto } from '../services/profilePhoto'
import Brand from './Brand'
import Icon from './Icon'
import ThemeToggle from './ThemeToggle'
import './Topbar.css'

type TopbarProps = {
  /** Sem ele, a busca é enviada ao dashboard, que filtra as transações. */
  onSearch?: (value: string) => void
  placeholder?: string
  initialSearch?: string
}

function Topbar({ onSearch, placeholder = 'Buscar transações...', initialSearch = '' }: TopbarProps) {
  const navigate = useNavigate()
  const { isDark, toggleTheme } = useTheme()
  const nome = useAccountName()
  const [busca, setBusca] = useState(initialSearch)
  const [fotoPerfil, setFotoPerfil] = useState<string | null>(() => getCurrentProfilePhoto())

  useEffect(() => subscribeToProfilePhoto(() => setFotoPerfil(getCurrentProfilePhoto())), [])

  const enviar = (event: FormEvent) => {
    event.preventDefault()
    if (!onSearch && busca.trim()) navigate('/dashboard', { state: { busca: busca.trim() } })
  }

  return (
    <div className="topbar">
      <Link to="/dashboard" className="topbar-brand" aria-label="Meu Financeiro, ir para o dashboard"><Brand /></Link>
      <form className="topbar-search" role="search" onSubmit={enviar}>
        <Icon name="search" size={18} />
        <input type="search" enterKeyHint="search" placeholder={placeholder} aria-label={placeholder.replace('...', '')} value={busca} onChange={(event) => { setBusca(event.target.value); onSearch?.(event.target.value) }} />
      </form>
      <div className="topbar-actions">
        <ThemeToggle isDark={isDark} onToggle={toggleTheme} />
        <button type="button" className="icon-button" aria-label="Notificações"><Icon name="bell" /></button>
        <Link to="/configuracoes" className="topbar-user" aria-label="Abrir perfil e configurações">
          <span className="topbar-avatar">{fotoPerfil ? <img src={fotoPerfil} alt="" /> : (nome.trim().charAt(0) || 'U').toLocaleUpperCase('pt-BR')}</span>
          <span className="topbar-user-name">{nome || 'Minha conta'}</span>
          <Icon name="chevron" size={15} />
        </Link>
      </div>
    </div>
  )
}

export default Topbar
