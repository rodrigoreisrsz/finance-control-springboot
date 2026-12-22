import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { naoAutorizado } from '../lib/errors.js'

const ISSUER = 'finance-control'

export interface TokenService {
  gerar(userId: number): string
  verificar(token: string): number
}

export function createTokenService(secret: string, expiresIn: string): TokenService {
  return {
    gerar(userId) {
      return jwt.sign({}, secret, {
        algorithm: 'HS256',
        issuer: ISSUER,
        subject: String(userId),
        expiresIn: expiresIn as jwt.SignOptions['expiresIn'],
      })
    },
    verificar(token) {
      try {
        const payload = jwt.verify(token, secret, { algorithms: ['HS256'], issuer: ISSUER })
        const userId = typeof payload === 'object' ? Number(payload.sub) : NaN
        if (!Number.isSafeInteger(userId) || userId <= 0) throw new Error('subject inválido')
        return userId
      } catch {
        throw naoAutorizado()
      }
    },
  }
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId?: number
    }
  }
}

export function requireAuth(tokens: TokenService) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const header = req.headers.authorization ?? ''
    const match = /^Bearer\s+(\S+)$/i.exec(header)
    if (!match?.[1]) throw naoAutorizado('Autenticação necessária.')
    req.userId = tokens.verificar(match[1])
    next()
  }
}

/** userId garantido pelo requireAuth. */
export function usuarioAtual(req: Request): number {
  if (req.userId === undefined) throw naoAutorizado('Autenticação necessária.')
  return req.userId
}
