export type Transcrever = (audio: Blob) => Promise<string>

/** Usa qualquer serviço compatível com POST /audio/transcriptions da OpenAI (Groq, OpenAI etc.). */
export function createTranscricao(opcoes: { url: string; apiKey: string; modelo: string }): Transcrever {
  return async (audio) => {
    const form = new FormData()
    // O Telegram grava mensagens de voz em OGG/Opus.
    form.append('file', audio, 'audio.ogg')
    form.append('model', opcoes.modelo)
    form.append('language', 'pt')
    form.append('response_format', 'json')

    const res = await fetch(`${opcoes.url.replace(/\/+$/, '')}/audio/transcriptions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${opcoes.apiKey}` },
      body: form,
      signal: AbortSignal.timeout(60_000),
    })
    if (!res.ok) throw new Error(`Transcrição falhou (${res.status}): ${(await res.text()).slice(0, 300)}`)
    const { text } = await res.json() as { text?: string }
    return (text ?? '').trim()
  }
}
