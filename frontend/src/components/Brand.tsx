import './Brand.css'

function Brand() {
  return (
    <span className="brand">
      <svg className="brand-mark" viewBox="0 0 36 32" fill="none" aria-hidden="true">
        <g fill="currentColor">
          <rect x="3" y="22" width="5" height="8" rx="1.2" />
          <rect x="11" y="18" width="5" height="12" rx="1.2" />
          <rect x="19" y="14" width="5" height="16" rx="1.2" />
          <rect x="27" y="10" width="5" height="20" rx="1.2" />
        </g>
        <path d="M3 17 12 10l5 3L30 3M23.5 2.5H31V10" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <strong>Meu Financeiro</strong>
    </span>
  )
}

export default Brand
