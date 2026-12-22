import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'

type ThemeContextValue = {
  isDark: boolean
  /** `origem` é o ponto da tela de onde o novo tema se abre. */
  toggleTheme: (origem?: { x: number; y: number }) => void
}

// Só guarda a escolha feita no botão; sem ela, vale a preferência do sistema.
// O script do index.html lê a mesma chave antes de a página aparecer.
const THEME_KEY = 'finance-control-theme-v4'

const DURACAO_MS = 600

function aplicarTema(isDark: boolean) {
  const root = document.documentElement
  root.classList.toggle('dark-theme', isDark)
  root.setAttribute('data-theme', isDark ? 'dark' : 'light')
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isDark ? '#131a14' : '#f5f7f2')
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [isDark, setIsDark] = useState<boolean>(() => {
    const inicial = document.documentElement.classList.contains('dark-theme')
    aplicarTema(inicial)
    return inicial
  })

  const toggleTheme = useCallback((origem?: { x: number; y: number }) => {
    const root = document.documentElement
    const trocar = () => {
      const proximo = !root.classList.contains('dark-theme')
      aplicarTema(proximo)
      try {
        localStorage.setItem(THEME_KEY, proximo ? 'dark' : 'light')
      } catch {
        // Sem armazenamento (modo privado), o tema vale só nesta visita.
      }
      flushSync(() => setIsDark(proximo))
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      trocar()
      return
    }

    // Navegadores sem View Transitions: esmaece as cores em vez de abrir o círculo.
    if (typeof document.startViewTransition !== 'function') {
      root.classList.add('theme-fade')
      trocar()
      window.setTimeout(() => root.classList.remove('theme-fade'), 400)
      return
    }

    const x = origem?.x ?? window.innerWidth / 2
    const y = origem?.y ?? 0
    const raio = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))
    document.startViewTransition(trocar).ready
      .then(() => {
        root.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${raio}px at ${x}px ${y}px)`] },
          { duration: DURACAO_MS, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', pseudoElement: '::view-transition-new(root)' },
        )
      })
      .catch(() => { /* Transição interrompida: o tema já foi trocado. */ })
  }, [])

  const value = useMemo(() => ({ isDark, toggleTheme }), [isDark, toggleTheme])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const context = useContext(ThemeContext)

  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider')
  }

  return context
}
