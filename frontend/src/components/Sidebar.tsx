import { Link, NavLink } from 'react-router-dom'
import Brand from './Brand'
import Icon from './Icon'
import { navLinks } from './navLinks'
import './Sidebar.css'

function Sidebar() {
  return (
    <aside className="sidebar">
      <Link to="/dashboard" className="sidebar-brand" aria-label="Meu Financeiro, ir para o início"><Brand /></Link>
      <nav aria-label="Navegação principal">
        <ul>
          {navLinks.map((link) => (
            <li key={link.to}>
              <NavLink to={link.to} className="sidebar-link" title={link.label}>
                <Icon name={link.icon} size={18} />
                <span className="sidebar-label">{link.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  )
}

export default Sidebar
