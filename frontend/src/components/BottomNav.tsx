import { NavLink } from 'react-router-dom'
import Icon from './Icon'
import { navLinks, novoRegistro } from './navLinks'
import './BottomNav.css'

const outros = navLinks.filter((link) => link !== novoRegistro)
// A ação principal fica no centro, ao alcance do polegar.
const itens = [...outros.slice(0, 2), novoRegistro, ...outros.slice(2)]

/** Navegação inferior, visível apenas no celular. */
function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Navegação principal">
      {itens.map((link) => (
        <NavLink key={link.to} to={link.to} className={`bottom-nav-link${link === novoRegistro ? ' destaque' : ''}`}>
          <span className="bottom-nav-icon"><Icon name={link === novoRegistro ? 'plus' : link.icon} size={link === novoRegistro ? 25 : 22} /></span>
          <span>{link.curto}</span>
        </NavLink>
      ))}
    </nav>
  )
}

export default BottomNav
