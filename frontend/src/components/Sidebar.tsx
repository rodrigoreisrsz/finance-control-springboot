import { Link, NavLink } from 'react-router-dom'
import Brand from './Brand'
import Icon from './Icon'
import { navLinks } from './navLinks'
import './Sidebar.css'

function Sidebar() {
  return (
    <aside className="sidebar">
      <Link to="/dashboard" className="sidebar-brand" aria-label="Meu Financeiro, ir para o dashboard"><Brand /></Link>
      <nav aria-label="Navegação principal">
        <ul>
          {navLinks.map((link) => (
            <li key={link.to}>
              <NavLink to={link.to} className="sidebar-link" title={link.label}>
                <span className="sidebar-link-icon"><Icon name={link.icon} size={17} /></span>
                <span className="sidebar-link-label">{link.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="sidebar-promo">
        <span className="sidebar-promo-icon"><Icon name="rocket" size={30} /></span>
        <strong>Continue evoluindo!</strong>
        <p>Seu futuro financeiro começa com organização.</p>
        <Link to="/cofres" className="primary-button">Ver metas →</Link>
      </div>
    </aside>
  )
}

export default Sidebar
