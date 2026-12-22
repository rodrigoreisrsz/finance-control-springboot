import type { ReactNode } from 'react'
import Brand from './Brand'
import './AuthLayout.css'

function AuthLayout({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <main className="auth">
      <Brand />
      <section className="card">
        <div className="card-band"><h1>{titulo}</h1></div>
        <div className="card-body">{children}</div>
      </section>
    </main>
  )
}

export default AuthLayout
