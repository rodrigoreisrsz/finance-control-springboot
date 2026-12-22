import type { IconName } from './Icon'

type NavItem = { to: string; label: string; curto: string; icon: IconName }

export const novoRegistro: NavItem = { to: '/registros/novo', label: 'Novo registro', curto: 'Adicionar', icon: 'transfer' }

export const navLinks: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', curto: 'Início', icon: 'home' },
  novoRegistro,
  { to: '/cofres', label: 'Metas', curto: 'Metas', icon: 'target' },
  { to: '/relatorios', label: 'Relatórios', curto: 'Relatórios', icon: 'chart' },
  { to: '/configuracoes', label: 'Configurações', curto: 'Conta', icon: 'settings' },
]
