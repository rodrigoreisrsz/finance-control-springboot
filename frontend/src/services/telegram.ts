import { apiJson } from './api'

export interface TelegramStatus {
  /** false quando o servidor não tem o bot configurado. */
  disponivel: boolean
  vinculado: boolean
}

export function buscarStatusTelegram(): Promise<TelegramStatus> {
  return apiJson('/telegram', 'Não foi possível consultar a conexão com o Telegram.')
}

/** Gera um link de uso único que abre o bot e conecta a conversa a esta conta. */
export function gerarLinkTelegram(): Promise<{ url: string }> {
  return apiJson('/telegram/vinculo', 'Não foi possível gerar o link do Telegram.', { method: 'POST' })
}

export function desconectarTelegram(): Promise<void> {
  return apiJson('/telegram/vinculo', 'Não foi possível desconectar o Telegram.', { method: 'DELETE' })
}
