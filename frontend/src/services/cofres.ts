import { apiJson } from './api'

/** Cofre com o progresso já calculado pela API. */
export interface Cofre {
  id: number
  nome: string
  meta: number
  valorAtual: number
  restante: number
  percentual: number
  metaAlcancada: boolean
}

export interface ResumoCofres {
  quantidade: number
  totalGuardado: number
  totalMeta: number
  progressoGeral: number
}

export interface CofrePayload {
  nome: string
  /** Valores como o usuário digitou; a API converte e valida. */
  meta: string
  deposito?: string
}

export interface Aporte {
  id: number
  cofreId: number
  cofreNome: string
  valor: number
  data: string
}

export interface AportePayload {
  cofreId: number
  valor: string
  data: string
}

export function listarCofres(): Promise<Cofre[]> {
  return apiJson('/cofre', 'Não foi possível carregar os cofres.')
}

export function buscarResumoCofres(): Promise<ResumoCofres> {
  return apiJson('/cofre/resumo', 'Não foi possível carregar o resumo dos cofres.')
}

export function criarCofre(payload: CofrePayload): Promise<Cofre> {
  return apiJson('/cofre', 'Não foi possível criar o cofre.', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function editarCofre(id: number, payload: Pick<CofrePayload, 'nome' | 'meta'>): Promise<Cofre> {
  return apiJson(`/cofre/${id}`, 'Não foi possível editar o cofre.', {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}

export function excluirCofre(id: number): Promise<void> {
  return apiJson(`/cofre/${id}`, 'Não foi possível excluir o cofre.', { method: 'DELETE' })
}

export function listarAportesDoCofre(cofreId: number): Promise<Aporte[]> {
  return apiJson(`/cofre/${cofreId}/aportes`, 'Não foi possível carregar o histórico de aportes.')
}

export function criarAporte(payload: AportePayload): Promise<Cofre> {
  return apiJson('/cofre/aportes', 'Não foi possível registrar o aporte.', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}
