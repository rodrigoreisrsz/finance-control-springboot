import { Outlet, useLocation } from 'react-router-dom'
import BottomNav from './BottomNav'
import './PageTransition.css'

const rotasPublicas = ['/login', '/cadastro']

function PageTransition() {
  const { pathname } = useLocation()
  const mostrarNavegacao = !rotasPublicas.includes(pathname) && sessionStorage.getItem('jwt') !== null

  return (
    <>
      <div key={pathname} className="page-transition">
        <Outlet />
      </div>
      {/* Fora da área animada: um ancestral com transform quebraria o position: fixed. */}
      {mostrarNavegacao && <BottomNav />}
    </>
  )
}

export default PageTransition
