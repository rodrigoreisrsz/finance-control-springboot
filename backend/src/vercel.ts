import express from 'express'
import { loadEnv } from './config/env.js'
import { montar } from './montar.js'

/**
 * Entrada do serviço "backend" na Vercel (ver vercel.json na raiz). O site e a API dividem o domínio,
 * por isso a API fica sob /api. Não há processo contínuo: o bot recebe as
 * mensagens pelo webhook, e não por long polling.
 */
const raiz = express()
raiz.disable('x-powered-by')
raiz.use('/api', montar(loadEnv()).app)

export default raiz
