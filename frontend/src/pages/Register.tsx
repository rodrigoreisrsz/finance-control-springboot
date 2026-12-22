import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { register } from '../services/authService'
import AuthLayout from '../components/AuthLayout'

function Register() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')

    if (password !== confirmPassword) {
      setError('As senhas não coincidem.')
      return
    }
    if (password.length < 6) {
      setError('A senha deve ter pelo menos 6 caracteres.')
      return
    }

    setLoading(true)
    try {
      await register({ name: name.trim(), email: email.trim(), password })
      navigate('/login', { replace: true, state: { registrationSuccess: true } })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ocorreu um erro inesperado.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout titulo="Criar conta">
      <form className="form-grid" onSubmit={handleSubmit}>
        <label className="field">
          Nome completo
          <input className="input" name="name" type="text" autoComplete="name" value={name} onChange={event => setName(event.target.value)} required maxLength={100} />
        </label>
        <label className="field">
          E-mail
          <input className="input" name="email" type="email" placeholder="seu@email.com" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} required />
        </label>
        <label className="field">
          Senha (mínimo 6 caracteres)
          <input className="input" name="password" type="password" autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} required minLength={6} />
        </label>
        <label className="field">
          Confirmar senha
          <input className="input" name="confirmPassword" type="password" autoComplete="new-password" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} required minLength={6} />
        </label>
        {error && <p className="panel-alert error" role="alert">{error}</p>}
        <button type="submit" className="primary-button" disabled={loading}>{loading ? 'Criando conta...' : 'Criar conta'}</button>
      </form>
      <p className="auth-switch">Já tem uma conta? <Link to="/login" className="text-link">Entrar</Link></p>
    </AuthLayout>
  )
}

export default Register
