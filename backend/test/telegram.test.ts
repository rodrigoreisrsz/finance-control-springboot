import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Database } from '../src/db/database.js'
import { createBot } from '../src/telegram/bot.js'
import type { TelegramClient, Update } from '../src/telegram/client.js'
import { createTestApp, createTestDatabase } from './helpers.js'

let db: Database
let app: ReturnType<typeof createTestApp>
let updateId = 1
let contas = 0

const telegram = {
  nomeDoBot: vi.fn(async () => 'FinanceControlBot'),
  buscarUpdates: vi.fn(async (): Promise<Update[]> => []),
  enviar: vi.fn<TelegramClient['enviar']>(async () => undefined),
  editar: vi.fn<TelegramClient['editar']>(async () => undefined),
  responderCallback: vi.fn<TelegramClient['responderCallback']>(async () => undefined),
  baixar: vi.fn(async () => new Blob(['ogg'])),
}
const transcrever = vi.fn(async () => 'Ganhei cem reais de presente hoje.')
const novoBot = (comAudio = true) =>
  createBot({ db, telegram, hoje: () => '2026-12-21', transcrever: comAudio ? transcrever : undefined })

beforeAll(async () => {
  db = await createTestDatabase()
  app = createTestApp(db)
})
afterAll(() => db.close())
beforeEach(() => vi.clearAllMocks())

const auth = (token: string) => ({ Authorization: `Bearer ${token}` })
const texto = (chatId: number, text: string, type = 'private'): Update =>
  ({ update_id: updateId++, message: { message_id: 1, chat: { id: chatId, type }, text } })
const voz = (chatId: number, duration = 3): Update =>
  ({ update_id: updateId++, message: { message_id: 1, chat: { id: chatId, type: 'private' }, voice: { file_id: 'f', duration } } })
const ultima = () => telegram.enviar.mock.calls.at(-1)!

async function novaConta() {
  const res = await request(app).post('/user').send({ name: 'T', email: `tg${++contas}@example.com`, password: 'segredo123' })
  return res.body.jwt as string
}
async function gerarCodigo(token: string) {
  const res = await request(app).post('/telegram/vinculo').set(auth(token)).expect(201)
  expect(res.body.url).toMatch(/^https:\/\/t\.me\/FinanceControlBot\?start=[\w-]{1,64}$/)
  return new URL(res.body.url).searchParams.get('start')!
}
async function conectar(chatId: number) {
  const token = await novaConta()
  await novoBot().processar(texto(chatId, `/start ${await gerarCodigo(token)}`))
  return token
}
const registros = async (token: string) => (await request(app).get('/registros').set(auth(token))).body

describe('vínculo', () => {
  it('conecta com código de uso único e desconecta', async () => {
    const token = await novaConta()
    expect((await request(app).get('/telegram').set(auth(token))).body).toEqual({ disponivel: true, vinculado: false })
    const codigo = await gerarCodigo(token)
    await novoBot().processar(texto(10, `/start ${codigo}`))
    expect((await request(app).get('/telegram').set(auth(token))).body.vinculado).toBe(true)

    await novoBot().processar(texto(11, `/start ${codigo}`))
    expect(ultima()[1]).toMatch(/expirou/)

    await request(app).delete('/telegram/vinculo').set(auth(token)).expect(204)
    await novoBot().processar(texto(10, 'Gastei 20R$, sorvete, hoje'))
    expect(ultima()[1]).toMatch(/não está conectada/)
    expect(await registros(token)).toEqual([])
  })

  it('recusa código vencido e exige login', async () => {
    const token = await novaConta()
    const codigo = await gerarCodigo(token)
    await db.query("update telegram_codigos set expira_em = now() - interval '1 second'")
    await novoBot().processar(texto(12, `/start ${codigo}`))
    expect(ultima()[1]).toMatch(/expirou/)
    await request(app).post('/telegram/vinculo').expect(401)
  })
})

describe('registros pelo bot', () => {
  it('registra texto, atualiza o dashboard e ignora reentrega', async () => {
    const token = await conectar(20)
    const update = texto(20, 'Gastei 20R$, sorvete, hoje')
    await novoBot().processar(update)
    await novoBot().processar(update)

    expect(await registros(token)).toMatchObject([{ nome: 'Sorvete', valor: 20, data: '2026-12-21', tipoRegistro: 'GASTO' }])
    const dashboard = await request(app).get('/dashboard').set(auth(token))
    expect(dashboard.body.resumo).toMatchObject({ despesas: 20, saldo: -20 })
  })

  it('registra áudio e mostra o que ouviu', async () => {
    const token = await conectar(21)
    await novoBot().processar(voz(21))
    expect(await registros(token)).toMatchObject([{ nome: 'Presente', valor: 100, tipoRegistro: 'GANHO' }])
    expect(ultima()[1]).toContain('Ouvi: "Ganhei cem reais')
  })

  it('não transcreve sem configuração, sem vínculo ou com áudio longo', async () => {
    await conectar(22)
    await novoBot(false).processar(voz(22))
    await novoBot().processar(voz(22, 500))
    await novoBot().processar(voz(999))
    expect(transcrever).not.toHaveBeenCalled()
  })

  it('desfaz somente registros da própria conta', async () => {
    const dono = await conectar(23)
    await conectar(24)
    await novoBot().processar(texto(23, 'Gastei 20R$, sorvete, hoje'))
    const data = ultima()[2]!.callback_data
    const clicar = (chatId: number) => novoBot().processar({
      update_id: updateId++,
      callback_query: { id: 'c', data, message: { message_id: 5, chat: { id: chatId, type: 'private' } } },
    })
    await clicar(24)
    expect(await registros(dono)).toHaveLength(1)
    await clicar(23)
    expect(await registros(dono)).toEqual([])
  })

  it('ignora grupos, e avisa quando valor é inválido ou algo falha', async () => {
    const token = await conectar(25)
    telegram.enviar.mockClear()
    await novoBot().processar(texto(25, 'Gastei 20R$, sorvete, hoje', 'group'))
    expect(telegram.enviar).not.toHaveBeenCalled()
    await novoBot().processar(texto(25, 'Gastei 0 reais, nada'))
    expect(ultima()[1]).toMatch(/maior que zero/)

    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    transcrever.mockRejectedValueOnce(new Error('fora do ar'))
    await novoBot().processar(voz(25))
    log.mockRestore()
    expect(ultima()[1]).toMatch(/deu errado/)
    expect(await registros(token)).toEqual([])
  })

  it('cria meta, soma progresso e desfaz sem apagar aportes', async () => {
    const token = await conectar(26)
    await conectar(27)
    const metas = async () => (await request(app).get('/cofre').set(auth(token))).body
    const clicar = (chatId: number, data: string) => novoBot().processar({
      update_id: updateId++,
      callback_query: { id: 'c', data, message: { message_id: 5, chat: { id: chatId, type: 'private' } } },
    })

    await novoBot().processar(texto(26, 'Meta do monitor -> adicionar progresso de 300R$'))
    expect(ultima()[1]).toMatch(/ainda não tem metas/)

    const criar = texto(26, 'Definir nova meta: comprar um novo monitor -> 350R$')
    await novoBot().processar(criar)
    const desfazerMeta = ultima()[2]!.callback_data
    await novoBot().processar(criar)
    expect(await metas()).toMatchObject([{ nome: 'Comprar um novo monitor', meta: 350, valorAtual: 0 }])

    const progresso = texto(26, 'Meta do monitor -> adicionar progresso de 300R$')
    await novoBot().processar(progresso)
    const desfazerProgresso = ultima()[2]!.callback_data
    expect(ultima()[1]).toMatch(/85%[^]*Faltam R\$\s50,00/)
    await novoBot().processar(progresso)
    expect(await metas()).toMatchObject([{ valorAtual: 300, restante: 50 }])

    await novoBot().processar(texto(26, 'Meta do carro -> adicionar progresso de 10R$'))
    expect(ultima()[1]).toMatch(/Não encontrei a meta "Carro"[^]*Comprar um novo monitor/)
    // Outra conta não enxerga nem altera a meta.
    await novoBot().processar(texto(27, 'Meta do monitor -> adicionar progresso de 10R$'))
    expect(ultima()[1]).toMatch(/ainda não tem metas/)
    await clicar(27, desfazerProgresso)
    await clicar(26, desfazerMeta)
    expect(await metas()).toMatchObject([{ valorAtual: 300 }])

    await clicar(26, desfazerProgresso)
    expect(await metas()).toMatchObject([{ valorAtual: 0 }])
    await novoBot().processar(texto(26, 'Adicionar 350 reais na meta do monitor'))
    expect(ultima()[1]).toMatch(/100%[^]*Meta alcançada/)
    await clicar(26, ultima()[2]!.callback_data)
    await clicar(26, desfazerMeta)
    expect(await metas()).toEqual([])
    expect(await registros(token)).toEqual([])
  })

  it('o polling confirma o offset e encerra', async () => {
    const offsets: number[] = []
    const buscarUpdates: TelegramClient['buscarUpdates'] = async (offset, signal) => {
      offsets.push(offset)
      if (offsets.length === 1) return [{ update_id: 500 }]
      return new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error('abortado'))))
    }
    const parar = createBot({ db, telegram: { ...telegram, buscarUpdates }, hoje: () => '2026-12-21' }).iniciar()
    await vi.waitFor(() => expect(offsets).toEqual([0, 501]))
    await parar()
  })
})
