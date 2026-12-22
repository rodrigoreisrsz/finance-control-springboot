import Icon from './Icon'
import './ThemeToggle.css'

type ThemeToggleProps = {
  isDark: boolean
  onToggle: (origem: { x: number; y: number }) => void
}

function ThemeToggle({ isDark, onToggle }: ThemeToggleProps) {
  const label = isDark ? 'Ativar tema claro' : 'Ativar tema escuro'
  return (
    <button
      className="icon-button theme-toggle"
      type="button"
      onClick={(event) => {
        const area = event.currentTarget.getBoundingClientRect()
        onToggle({ x: area.left + area.width / 2, y: area.top + area.height / 2 })
      }}
      aria-label={label}
      title={label}
    >
      <span className={isDark ? 'visivel' : ''}><Icon name="sun" /></span>
      <span className={isDark ? '' : 'visivel'}><Icon name="moon" /></span>
    </button>
  )
}

export default ThemeToggle
