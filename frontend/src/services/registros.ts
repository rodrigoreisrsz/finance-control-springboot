import { apiJson } from './api'

export type TipoRegistro = 'GANHO' | 'GASTO'

export interface Registro {
  id: number
  nome: string
  valor: number
  data: string
  descricao: string
  tipoRegistro: TipoRegistro
  /** Deduzida pela API a partir do nome e da descrição. */
  categoria?: string
}

export interface RegistroPayload {
  nome: string
  /** Texto como o usuário digitou ("1.234,56"); a API faz a conversão. */
  valor: string
  descricao: string
  data: string
  tipoRegistro: TipoRegistro
}

/** Lista os registros do usuário, já ordenados do mais recente ao mais antigo. */
export function listarRegistros(): Promise<Registro[]> {
  return apiJson('/registros', 'Não foi possível carregar os registros.')
}

export function criarRegistro(payload: RegistroPayload): Promise<Registro> {
  return apiJson('/registros', 'Não foi possível cadastrar o registro.', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function editarRegistro(id: number, payload: RegistroPayload): Promise<Registro> {
  return apiJson(`/registros/${id}`, 'Não foi possível editar o registro.', {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}

export function excluirRegistro(id: number): Promise<void> {
  return apiJson(`/registros/${id}`, 'Não foi possível excluir o registro.', { method: 'DELETE' })
}
