import type { NextFunction, Request, Response } from 'express'
import { HttpError } from '../lib/errors.js'

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({ error: 'Rota não encontrada.' })
}

export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message })
    return
  }

  // JSON malformado no corpo da requisição.
  if (error instanceof SyntaxError && 'status' in error && error.status === 400) {
    res.status(400).json({ error: 'O corpo da requisição não é um JSON válido.' })
    return
  }

  if (typeof error === 'object' && error !== null && 'type' in error && error.type === 'entity.too.large') {
    res.status(413).json({ error: 'O corpo da requisição é grande demais.' })
    return
  }

  console.error(error)
  res.status(500).json({ error: 'Erro interno no servidor.' })
}
