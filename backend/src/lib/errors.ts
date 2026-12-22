export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
  }
}

export const naoEncontrado = (mensagem: string) => new HttpError(404, mensagem)
export const requisicaoInvalida = (mensagem: string) => new HttpError(400, mensagem)
export const naoAutorizado = (mensagem = 'Token inválido ou expirado.') => new HttpError(401, mensagem)
export const conflito = (mensagem: string) => new HttpError(409, mensagem)
