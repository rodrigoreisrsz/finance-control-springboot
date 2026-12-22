const API_URL = import.meta.env.VITE_API_URL

export async function apiFetch(
  path: string,
  options: RequestInit = {},
): Promise<Response> {
  const jwt = sessionStorage.getItem('jwt')

  const headers = new Headers(options.headers)

  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  if (jwt) {
    headers.set('Authorization', `Bearer ${jwt}`)
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  })

  if (response.status === 401) {
    sessionStorage.removeItem('jwt')
  }

  return response
}

async function lerErro(response: Response, fallback: string) {
  try {
    const body = await response.json()
    const mensagem = body?.error ?? body?.message
    return typeof mensagem === 'string' && mensagem.trim() ? mensagem : fallback
  } catch {
    return fallback
  }
}

/** Faz a requisição e devolve o JSON, ou lança Error com a mensagem da API. */
export async function apiJson<T>(path: string, fallback: string, options: RequestInit = {}): Promise<T> {
  const response = await apiFetch(path, options)
  if (!response.ok) throw new Error(await lerErro(response, fallback))
  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}
