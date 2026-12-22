import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Brand from './Brand'
import SearchField from './SearchField'
import ThemeToggle from './ThemeToggle'
import './Topbar.css'

type TopbarProps = {
  titulo: string
  busca?: { valor: string; onChange: (valor: string) => void; placeholder: string }
  /** Link ou botão à direita do título. */
  children?: ReactNode
}

/** Cabeçalho da página: título à esquerda e, à direita, a busca ou uma ação e a troca de tema. */
function Topbar({ titulo, busca, children }: TopbarProps) {
  return (
    <header className="topbar">
      <Link to="/dashboard" className="topbar-brand" aria-label="Meu Financeiro, ir para o início"><Brand /></Link>
      <h1>{titulo}</h1>
      {busca && <SearchField {...busca} />}
      {children}
      <ThemeToggle />
    </header>
  )
}

export default Topbar
