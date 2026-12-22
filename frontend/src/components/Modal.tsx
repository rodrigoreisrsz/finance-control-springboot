import { useEffect, useId, useRef, type ReactNode } from 'react'
import './Modal.css'

type Props = { titulo: string; onClose: () => void; children: ReactNode }

/** <dialog> nativo: prende o foco, fecha com Esc e devolve o foco ao botão de origem. */
function Modal({ titulo, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const tituloId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const origem = document.activeElement
    if (!dialog.open) dialog.showModal()
    dialog.querySelector('input')?.focus()
    return () => {
      dialog.close()
      if (origem instanceof HTMLElement) origem.focus()
    }
  }, [])

  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby={tituloId}
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}
    >
      <header>
        <h2 id={tituloId}>{titulo}</h2>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Fechar">×</button>
      </header>
      <div className="modal-body">{children}</div>
    </dialog>
  )
}

export default Modal
