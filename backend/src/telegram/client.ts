/** Cliente mínimo da Bot API do Telegram. Só declara os campos usados aqui. */
export interface Arquivo {
  file_id: string
  duration: number
  file_size?: number
}

export interface Mensagem {
  message_id: number
  chat: { id: number; type: string }
  text?: string
  voice?: Arquivo
  audio?: Arquivo
}

export interface Update {
  update_id: number
  message?: Mensagem
  callback_query?: { id: string; data?: string; message?: Mensagem }
}

export interface Botao {
  text: string
  callback_data: string
}

export interface TelegramClient {
  nomeDoBot(): Promise<string>
  buscarUpdates(offset: number, signal: AbortSignal): Promise<Update[]>
  enviar(chatId: number, texto: string, botao?: Botao): Promise<void>
  editar(chatId: number, messageId: number, texto: string): Promise<void>
  responderCallback(id: string, texto?: string): Promise<void>
  baixar(fileId: string): Promise<Blob>
}

const ESPERA_POLLING_S = 50

export function createTelegramClient(token: string): TelegramClient {
  // As URLs contêm o token do bot: nunca as inclua em logs ou mensagens de erro.
  async function chamar<T>(metodo: string, corpo: object = {}, signal = AbortSignal.timeout(15_000)): Promise<T> {
    const res = await fetch(`https://api.telegram.org/bot${token}/${metodo}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo),
      signal,
    })
    const json = await res.json().catch(() => null) as { ok: boolean; result: T; description?: string } | null
    if (!json?.ok) throw new Error(`Telegram ${metodo} falhou (${res.status}): ${json?.description ?? 'resposta inválida'}`)
    return json.result
  }

  let nome: string | undefined

  return {
    async nomeDoBot() {
      nome ??= (await chamar<{ username: string }>('getMe')).username
      return nome
    },
    buscarUpdates: (offset, signal) =>
      chamar('getUpdates', { offset, timeout: ESPERA_POLLING_S, allowed_updates: ['message', 'callback_query'] },
        AbortSignal.any([signal, AbortSignal.timeout((ESPERA_POLLING_S + 15) * 1000)])),
    async enviar(chatId, texto, botao) {
      await chamar('sendMessage', {
        chat_id: chatId,
        text: texto,
        ...(botao && { reply_markup: { inline_keyboard: [[botao]] } }),
      })
    },
    async editar(chatId, messageId, texto) {
      await chamar('editMessageText', { chat_id: chatId, message_id: messageId, text: texto })
    },
    async responderCallback(id, texto) {
      await chamar('answerCallbackQuery', { callback_query_id: id, text: texto })
    },
    async baixar(fileId) {
      const { file_path } = await chamar<{ file_path: string }>('getFile', { file_id: fileId })
      const res = await fetch(`https://api.telegram.org/file/bot${token}/${file_path}`, { signal: AbortSignal.timeout(30_000) })
      if (!res.ok) throw new Error(`Download do áudio falhou (${res.status}).`)
      return res.blob()
    },
  }
}
