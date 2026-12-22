import type { Database } from '../db/database.js'
import { dataBr } from '../lib/dates.js'
import { HttpError } from '../lib/errors.js'
import { centavosParaBanco, formatarBRL } from '../lib/money.js'
import { validar } from '../lib/validation.js'
import {
  aporteSchema, criarCofreSchema, excluirAporte, excluirCofreVazio, inserirAporte, inserirCofre, listarCofresDoUsuario,
} from '../routes/cofres.js'
import { excluirRegistro, inserirRegistro, registroSchema } from '../routes/registros.js'
import type { Mensagem, TelegramClient, Update } from './client.js'
import { interpretarMensagem } from './interpretar.js'
import { encontrarMetas, interpretarMeta, type InterpretacaoMeta } from './interpretarMeta.js'
import type { Transcrever } from './transcricao.js'
import { usuarioDoChat, vincular } from './vinculos.js'

const EXEMPLOS = `Envie texto ou áudio no padrão: valor, produto, data.

Exemplos:
• Gastei 20R$, sorvete, hoje
• Ganhei R$ 1.500,00, freela, ontem
• Paguei 89,90, internet, 15/12

Sem a data, considero hoje.

Metas:
• Definir nova meta: comprar um novo monitor -> 350R$
• Meta do monitor -> adicionar progresso de 100R$`

const SEM_VINCULO = 'Esta conversa ainda não está conectada a uma conta. No site, abra Configurações > Telegram e clique em "Conectar Telegram".'
const DURACAO_MAXIMA_S = 120

const MAXIMO_METAS_LISTADAS = 20

/** A API devolve reais; formatarBRL recebe centavos. */
const reais = (valor: number) => formatarBRL(Math.round(valor * 100))

export interface BotOptions {
  db: Database
  telegram: TelegramClient
  hoje: () => string
  /** Ausente quando a transcrição não está configurada. */
  transcrever?: Transcrever
}

export function createBot({ db, telegram, hoje, transcrever }: BotOptions) {
  type MetaLida = Extract<InterpretacaoMeta, { ok: true }>

  async function criarMeta(updateId: number, chatId: number, userId: number, lida: MetaLida, ouvi: string) {
    const dados = validar(criarCofreSchema, { nome: lida.nome, meta: centavosParaBanco(lida.centavos) })
    const meta = await inserirCofre(db, userId, dados, hoje(), updateId)
    if (!meta) return // Mensagem já processada numa entrega anterior.
    await telegram.enviar(chatId, `${ouvi}🎯 Meta criada\n${meta.nome}\n${reais(meta.meta)}`,
      { text: 'Desfazer', callback_data: `desfazer:meta:${meta.id}` })
  }

  async function adicionarProgresso(
    updateId: number, chatId: number, userId: number, lida: Extract<MetaLida, { acao: 'progresso' }>, ouvi: string,
  ) {
    const metas = await listarCofresDoUsuario(db, userId)
    if (!metas.length) {
      return telegram.enviar(chatId, `${ouvi}Você ainda não tem metas. Crie uma assim:\nDefinir nova meta: comprar um novo monitor -> 350R$`)
    }
    const encontradas = encontrarMetas(metas, lida.nome)
    const [alvo] = encontradas
    if (!alvo || encontradas.length > 1) {
      const opcoes = alvo ? encontradas : metas
      const lista = opcoes.slice(0, MAXIMO_METAS_LISTADAS).map((m) => `• ${m.nome}`).join('\n')
      const nome = lida.nome.slice(0, 80)
      return telegram.enviar(chatId, ouvi + (alvo
        ? `Encontrei mais de uma meta para "${nome}". Envie de novo com o nome completo:\n${lista}`
        : `Não encontrei a meta "${nome}". Suas metas:\n${lista}`))
    }

    const dados = validar(aporteSchema, { cofreId: alvo.id, valor: centavosParaBanco(lida.centavos), data: lida.data })
    const criado = await inserirAporte(db, userId, dados, hoje(), updateId)
    if (!criado) return // Mensagem já processada numa entrega anterior.
    const { cofre: meta, aporteId } = criado
    const situacao = meta.metaAlcancada ? '🎉 Meta alcançada!' : `Faltam ${reais(meta.restante)}`
    await telegram.enviar(chatId,
      `${ouvi}📈 Progresso adicionado\n${meta.nome}\n+ ${formatarBRL(dados.valor)} em ${dataBr(lida.data)}\n` +
      `${reais(meta.valorAtual)} de ${reais(meta.meta)} (${Math.floor(meta.percentual)}%)\n${situacao}`,
      { text: 'Desfazer', callback_data: `desfazer:progresso:${aporteId}` })
  }

  async function tratarMensagem(updateId: number, msg: Mensagem) {
    const chatId = msg.chat.id
    // Em grupos, qualquer participante registraria na conta vinculada.
    if (msg.chat.type !== 'private') return

    const comando = /^\/(\w+)(?:@\w+)?(?:\s+(\S+))?/.exec(msg.text ?? '')
    if (comando?.[1] === 'start' && comando[2]) {
      const ok = await vincular(db, comando[2], chatId)
      await telegram.enviar(chatId, ok
        ? `Conta conectada! ✅\n\n${EXEMPLOS}`
        : 'Este link expirou ou já foi usado. Gere outro no site, em Configurações > Telegram.')
      return
    }

    const userId = await usuarioDoChat(db, chatId)
    if (userId === null) return telegram.enviar(chatId, SEM_VINCULO)
    if (comando) return telegram.enviar(chatId, EXEMPLOS)

    const audio = msg.voice ?? msg.audio
    let texto = msg.text
    let ouvi = ''
    if (audio) {
      if (!transcrever) return telegram.enviar(chatId, 'Ainda não consigo ouvir áudios por aqui. Envie por texto.')
      if (audio.duration > DURACAO_MAXIMA_S) return telegram.enviar(chatId, 'O áudio é longo demais. Envie um de até 2 minutos.')
      texto = await transcrever(await telegram.baixar(audio.file_id))
      if (!texto) return telegram.enviar(chatId, 'Não consegui entender o áudio. Tente de novo ou envie por texto.')
      ouvi = `🎙 Ouvi: "${texto.slice(0, 500)}"\n\n`
    }
    if (!texto) return telegram.enviar(chatId, EXEMPLOS)

    const meta = interpretarMeta(texto, hoje())
    if (meta) {
      if (!meta.ok) return telegram.enviar(chatId, `${ouvi}${meta.erro}\n\n${EXEMPLOS}`)
      try {
        if (meta.acao === 'criar') await criarMeta(updateId, chatId, userId, meta, ouvi)
        else await adicionarProgresso(updateId, chatId, userId, meta, ouvi)
      } catch (error) {
        if (!(error instanceof HttpError)) throw error
        await telegram.enviar(chatId, `${ouvi}${error.message}`)
      }
      return
    }

    const lido = interpretarMensagem(texto, hoje())
    if (!lido.ok) return telegram.enviar(chatId, `${ouvi}${lido.erro}\n\n${EXEMPLOS}`)

    let dados
    try {
      const { centavos, ...campos } = lido.registro
      dados = validar(registroSchema, { ...campos, valor: centavosParaBanco(centavos), descricao: 'Adicionado pelo Telegram' })
    } catch (error) {
      if (error instanceof HttpError) return telegram.enviar(chatId, `${ouvi}${error.message}`)
      throw error
    }

    const registro = await inserirRegistro(db, userId, dados, updateId)
    if (!registro) return // Mensagem já registrada numa entrega anterior.

    const titulo = dados.tipoRegistro === 'GANHO' ? '🟢 Ganho registrado' : '🔴 Gasto registrado'
    await telegram.enviar(chatId,
      `${ouvi}${titulo}\n${dados.nome}\n${formatarBRL(dados.valor)}\n${dataBr(dados.data)}`,
      { text: 'Desfazer', callback_data: `desfazer:${registro.id}` })
  }

  async function tratarBotao({ id, data, message }: NonNullable<Update['callback_query']>) {
    const [, tipo, idTexto] = /^desfazer:(?:(meta|progresso):)?(\d+)$/.exec(data ?? '') ?? []
    const alvoId = Number(idTexto)
    const userId = message && message.chat.type === 'private' ? await usuarioDoChat(db, message.chat.id) : null
    if (!message || !alvoId || userId === null) return telegram.responderCallback(id, 'Não foi possível desfazer.')

    let resposta: string
    if (tipo === 'meta') {
      resposta = await excluirCofreVazio(db, userId, alvoId)
        ? '↩️ Meta desfeita.'
        : 'Esta meta já não existe ou já tem progresso. Para excluí-la com o progresso, use o site.'
    } else if (tipo === 'progresso') {
      resposta = await excluirAporte(db, userId, alvoId) ? '↩️ Progresso desfeito.' : 'Este progresso já não existe.'
    } else {
      resposta = await excluirRegistro(db, userId, alvoId) ? '↩️ Registro desfeito.' : 'Este registro já não existe.'
    }
    await telegram.responderCallback(id)
    await telegram.editar(message.chat.id, message.message_id, resposta)
  }

  async function processar(update: Update) {
    try {
      if (update.message) await tratarMensagem(update.update_id, update.message)
      else if (update.callback_query) await tratarBotao(update.callback_query)
    } catch (error) {
      console.error('Falha ao processar mensagem do Telegram:', error)
      const chatId = update.message?.chat.id
      if (chatId !== undefined) {
        await telegram.enviar(chatId, 'Algo deu errado. Confira no site se os dados foram salvos antes de tentar de novo.')
          .catch(() => undefined)
      }
    }
  }

  /** Recebe mensagens por long polling. Devolve a função que encerra o ciclo. */
  function iniciar() {
    const controle = new AbortController()
    const { signal } = controle

    const ciclo = (async () => {
      let offset = 0
      while (!signal.aborted) {
        try {
          for (const update of await telegram.buscarUpdates(offset, signal)) {
            await processar(update)
            offset = update.update_id + 1
            if (signal.aborted) break
          }
        } catch (error) {
          if (signal.aborted) break
          console.error('Falha ao buscar mensagens do Telegram:', error instanceof Error ? error.message : error)
          await new Promise<void>((resolve) => {
            const timer = setTimeout(resolve, 5_000)
            signal.addEventListener('abort', () => { clearTimeout(timer); resolve() }, { once: true })
          })
        }
      }
    })()

    return async () => {
      controle.abort()
      await ciclo
    }
  }

  return { processar, iniciar }
}
