import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Database } from '../src/db/database.js'
import { createTestApp, createTestDatabase } from './helpers.js'

let db: Database
let app: ReturnType<typeof createTestApp>

beforeAll(async () => {
  db = await createTestDatabase()
  app = createTestApp(db)
})

afterAll(async () => {
  await db.close()
})

async function novoUsuario(email: string) {
  const res = await request(app).post('/user').send({ name: 'Teste', email, password: 'segredo123' })
  expect(res.status).toBe(201)
  return { token: res.body.jwt as string, id: res.body.id as number }
}

const auth = (token: string) => ({ Authorization: `Bearer ${token}` })

describe('usuários', () => {
  it('cadastra, faz login e devolve o perfil', async () => {
    await novoUsuario('Ana@Example.com')

    const login = await request(app).post('/user/login').send({ email: 'ana@example.com', password: 'segredo123' })
    expect(login.status).toBe(200)
    expect(login.body.jwt).toBeTypeOf('string')

    const me = await request(app).get('/user/me').set(auth(login.body.jwt))
    expect(me.body).toMatchObject({ name: 'Teste', email: 'ana@example.com' })
  })

  it('recusa e-mail duplicado com 409 e senha errada com 401', async () => {
    await novoUsuario('dup@example.com')
    const dup = await request(app).post('/user').send({ name: 'X', email: 'DUP@example.com', password: 'segredo123' })
    expect(dup.status).toBe(409)

    const login = await request(app).post('/user/login').send({ email: 'dup@example.com', password: 'errada' })
    expect(login.status).toBe(401)
  })

  it('exige token nas rotas privadas', async () => {
    expect((await request(app).get('/registros')).status).toBe(401)
    expect((await request(app).get('/dashboard').set(auth('invalido'))).status).toBe(401)
  })
})

describe('registros e saldo', () => {
  it('calcula o saldo no servidor e reflete edição e exclusão', async () => {
    const { token } = await novoUsuario('saldo@example.com')

    const salario = await request(app).post('/registros').set(auth(token))
      .send({ nome: 'Salário', valor: '1.234,56', data: '2026-12-05', tipoRegistro: 'GANHO' })
    expect(salario.status).toBe(201)
    expect(salario.body.valor).toBe(1234.56)

    const mercado = await request(app).post('/registros').set(auth(token))
      .send({ nome: 'Mercado', valor: 0.1, data: '2026-12-06', tipoRegistro: 'GASTO' })
    await request(app).post('/registros').set(auth(token))
      .send({ nome: 'Padaria', valor: 0.2, data: '2026-12-07', tipoRegistro: 'GASTO' })

    let saldo = await request(app).get('/saldo').set(auth(token))
    expect(saldo.body).toEqual({ entradas: 1234.56, despesas: 0.3, saldo: 1234.26 })

    await request(app).put(`/registros/${mercado.body.id}`).set(auth(token))
      .send({ nome: 'Mercado', valor: '100', data: '2026-12-06', tipoRegistro: 'GASTO' })
    saldo = await request(app).get('/saldo').set(auth(token))
    expect(saldo.body.saldo).toBe(1134.36)

    await request(app).delete(`/registros/${mercado.body.id}`).set(auth(token)).expect(204)
    saldo = await request(app).get('/saldo').set(auth(token))
    expect(saldo.body.saldo).toBe(1234.36)
  })

  it('valida tipo, valor e data', async () => {
    const { token } = await novoUsuario('valida@example.com')
    const base = { nome: 'X', valor: 10, data: '2026-12-01', tipoRegistro: 'GANHO' }

    for (const invalido of [
      { ...base, tipoRegistro: undefined },
      { ...base, valor: -5 },
      { ...base, valor: 'abc' },
      { ...base, valor: undefined },
      { ...base, data: '2026-02-30' },
      { ...base, nome: '   ' },
    ]) {
      const res = await request(app).post('/registros').set(auth(token)).send(invalido)
      expect(res.status, JSON.stringify(invalido)).toBe(400)
      expect(res.body.error).toBeTypeOf('string')
    }
  })

  it('não deixa um usuário ver ou apagar registros de outro', async () => {
    const dono = await novoUsuario('dono@example.com')
    const outro = await novoUsuario('outro@example.com')
    const criado = await request(app).post('/registros').set(auth(dono.token))
      .send({ nome: 'Privado', valor: 10, data: '2026-12-01', tipoRegistro: 'GANHO' })

    expect((await request(app).get(`/registros/${criado.body.id}`).set(auth(outro.token))).status).toBe(404)
    expect((await request(app).delete(`/registros/${criado.body.id}`).set(auth(outro.token))).status).toBe(404)
    expect((await request(app).get('/registros').set(auth(outro.token))).body).toEqual([])
  })
})

describe('cofres', () => {
  it('registra o depósito inicial como aporte e calcula progresso', async () => {
    const { token } = await novoUsuario('cofre@example.com')

    const criado = await request(app).post('/cofre').set(auth(token))
      .send({ nome: 'Viagem', meta: '5.000,00', deposito: '1.250,00' })
    expect(criado.status).toBe(201)
    expect(criado.body).toMatchObject({ meta: 5000, valorAtual: 1250, restante: 3750, percentual: 25, metaAlcancada: false })

    const aporte = await request(app).post('/cofre/aportes').set(auth(token))
      .send({ cofreId: criado.body.id, valor: 4000, data: '2026-12-10' })
    expect(aporte.body).toMatchObject({ valorAtual: 5250, restante: 0, percentual: 100, metaAlcancada: true })

    const historico = await request(app).get(`/cofre/${criado.body.id}/aportes`).set(auth(token))
    expect(historico.body.map((a: { valor: number; data: string }) => [a.valor, a.data])).toEqual([
      [1250, '2026-12-21'],
      [4000, '2026-12-10'],
    ].sort((a, b) => String(b[1]).localeCompare(String(a[1]))))

    await request(app).post('/cofre').set(auth(token)).send({ nome: 'Carro', meta: 5000 })
    const resumo = await request(app).get('/cofre/resumo').set(auth(token))
    expect(resumo.body).toEqual({ quantidade: 2, totalGuardado: 5250, totalMeta: 10000, progressoGeral: 50 })
  })

  it('exclui cofre com aportes e recusa aporte inválido', async () => {
    const { token } = await novoUsuario('excluir@example.com')
    const criado = await request(app).post('/cofre').set(auth(token)).send({ nome: 'Reserva', meta: 100, deposito: 10 })

    const invalido = await request(app).post('/cofre/aportes').set(auth(token)).send({ cofreId: criado.body.id, valor: -1 })
    expect(invalido.status).toBe(400)

    await request(app).delete(`/cofre/${criado.body.id}`).set(auth(token)).expect(204)
    expect((await request(app).get('/cofre/aportes').set(auth(token))).body).toEqual([])
  })

  it('não permite aporte em cofre de outro usuário', async () => {
    const dono = await novoUsuario('cofre-dono@example.com')
    const outro = await novoUsuario('cofre-outro@example.com')
    const criado = await request(app).post('/cofre').set(auth(dono.token)).send({ nome: 'Meu', meta: 100 })

    const res = await request(app).post('/cofre/aportes').set(auth(outro.token)).send({ cofreId: criado.body.id, valor: 10 })
    expect(res.status).toBe(404)
  })
})

describe('dashboard e relatórios', () => {
  it('agrega tudo no servidor', async () => {
    const { token } = await novoUsuario('relatorio@example.com')
    const registros = [
      { nome: 'Salário', valor: 5000, data: '2026-11-05', tipoRegistro: 'GANHO' },
      { nome: 'Aluguel', valor: 1500, data: '2026-11-10', tipoRegistro: 'GASTO' },
      { nome: 'Salário', valor: 5000, data: '2026-12-05', tipoRegistro: 'GANHO' },
      { nome: 'Aluguel', valor: 1500, data: '2026-12-10', tipoRegistro: 'GASTO' },
      { nome: 'Farmácia', valor: 500, data: '2026-12-11', tipoRegistro: 'GASTO' },
      { nome: 'Futuro', valor: 1, data: '2027-01-02', tipoRegistro: 'GANHO' },
    ]
    for (const r of registros) {
      await request(app).post('/registros').set(auth(token)).send(r).expect(201)
    }

    const dashboard = await request(app).get('/dashboard').set(auth(token))
    expect(dashboard.body.resumo).toMatchObject({ entradas: 10001, despesas: 3500, saldo: 6501 })
    expect(dashboard.body.mensal).toHaveLength(6)
    expect(dashboard.body.mensal.at(-1)).toMatchObject({ mes: '2026-12', rotulo: 'dez', entradas: 5000, despesas: 2000 })
    expect(dashboard.body.distribuicao.percentualEntradas + dashboard.body.distribuicao.percentualDespesas).toBe(100)

    const mensal = await request(app).get('/relatorios/mensal?mes=2026-12').set(auth(token))
    expect(mensal.body.totais).toEqual({ entradas: 5000, despesas: 2000, saldo: 3000 })
    expect(mensal.body.mesAnterior.saldo).toBe(3500)
    expect(mensal.body.variacaoPercentual).toBe(-14.3)
    expect(mensal.body.categorias).toEqual([
      { categoria: 'Moradia', valor: 1500, percentual: 75 },
      { categoria: 'Saúde', valor: 500, percentual: 25 },
    ])
    expect(mensal.body.insights).toHaveLength(3)

    const periodo = await request(app).get('/relatorios/periodo?periodo=last-3-months').set(auth(token))
    expect(periodo.body).toMatchObject({ inicio: '2026-10-01', fim: '2026-12-21', quantidadeRegistros: 5 })
    expect(periodo.body.totais).toEqual({ entradas: 10000, despesas: 3500, saldo: 6500 })
    expect(periodo.body.registros[0].data).toBe('2026-11-05')

    const invalido = await request(app).get('/relatorios/periodo?periodo=custom&inicio=2026-12-10&fim=2026-12-01').set(auth(token))
    expect(invalido.status).toBe(400)
  })
})
