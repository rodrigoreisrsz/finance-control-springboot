import { useState } from 'react'
import type { FormEvent } from 'react'
import { login } from '../services/authService'
import { setCurrentAccountId } from '../services/profilePhoto'
import AuthLayout from '../components/AuthLayout'
import { Link, useLocation, useNavigate } from 'react-router-dom'

function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const registrationSuccess = Boolean((location.state as { registrationSuccess?: boolean } | null)?.registrationSuccess)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    setError('')
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email)) {
      setError('Por favor, insira um e-mail válido.')
      return
    }
    setLoading(true)

    try {
      const user = await login({ email, password })

      sessionStorage.setItem('jwt', user.jwt)
      setCurrentAccountId(user.id)
      navigate('/dashboard')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Ocorreu um erro inesperado.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout titulo="Entrar">
      {registrationSuccess && <p className="panel-alert" role="status">Conta criada. Entre para continuar.</p>}

      <form className="form-grid" onSubmit={handleSubmit}>
        <label className="field">
          E-mail
          <input className="input" name="email" type="email" placeholder="seu@email.com" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </label>

        <div className="field">
          <div className="auth-password-label">
            <label htmlFor="password">Senha</label>
            <a className="text-link" href="#">Esqueceu sua senha?</a>
          </div>
          <input id="password" className="input" name="password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
        </div>

        {error && <p className="panel-alert error" role="alert">{error}</p>}

        <button type="submit" className="primary-button" disabled={loading}>{loading ? 'Entrando...' : 'Entrar'}</button>
      </form>

      <p className="auth-switch">Ainda não tem uma conta? <Link to="/cadastro" className="text-link">Criar conta</Link></p>
    </AuthLayout>
  )
}

export default Login
