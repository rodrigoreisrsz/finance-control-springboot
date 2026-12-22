import { useEffect, useState } from 'react'
import { buscarPerfil } from '../services/account'

let cache: { jwt: string; nome: string } | null = null

const nomeEmCache = () => (cache && cache.jwt === sessionStorage.getItem('jwt') ? cache.nome : '')

/** Nome do usuário logado, consultado uma vez por sessão. Vazio enquanto não estiver disponível. */
export function useAccountName() {
  const [nome, setNome] = useState(nomeEmCache)

  useEffect(() => {
    const jwt = sessionStorage.getItem('jwt')
    if (!jwt || nomeEmCache()) return
    let ativo = true
    buscarPerfil()
      .then((perfil) => {
        cache = { jwt, nome: perfil.name }
        if (ativo) setNome(perfil.name)
      })
      .catch(() => { /* Sem o nome, a barra mostra "Minha conta". */ })
    return () => { ativo = false }
  }, [])

  return nome
}
