import { useTheme } from '../contexts/ThemeContext'
import Icon from './Icon'
import './ThemeToggle.css'

/** O novo tema se abre em círculo a partir deste botão. */
function ThemeToggle() {
  const { isDark, toggleTheme } = useTheme()
  return (
    <button
      className="icon-button theme-toggle"
      type="button"
      onClick={(event) => {
        const area = event.currentTarget.getBoundingClientRect()
        toggleTheme({ x: area.left + area.width / 2, y: area.top + area.height / 2 })
      }}
      aria-label="Tema escuro"
      aria-pressed={isDark}
      title={isDark ? 'Mudar para o tema claro' : 'Mudar para o tema escuro'}
    >
      <span className="sol"><Icon name="sun" /></span>
      <span className="lua"><Icon name="moon" /></span>
    </button>
  )
}

export default ThemeToggle
