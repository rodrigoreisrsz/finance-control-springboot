import Icon from './Icon'

type Props = { valor: string; onChange: (valor: string) => void; placeholder: string; autoFocus?: boolean }

function SearchField({ valor, onChange, placeholder, autoFocus }: Props) {
  return (
    <label className="search">
      <Icon name="search" size={16} />
      <input type="search" enterKeyHint="search" placeholder={placeholder} aria-label={placeholder.replace('...', '')} value={valor} autoFocus={autoFocus} onChange={(event) => onChange(event.target.value)} />
    </label>
  )
}

export default SearchField
