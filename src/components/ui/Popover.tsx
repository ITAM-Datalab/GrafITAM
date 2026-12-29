import { useEffect, useRef, useState, type ReactNode } from 'react'
import { popover } from './styles'

interface Props {
  /** Contenido del botón disparador; recibe si está abierto. */
  trigger: (open: boolean) => ReactNode
  triggerClassName?: string
  triggerLabel?: string
  align?: 'left' | 'right'
  /** Clases del contenedor (ej. `min-w-0` para que el botón pueda encogerse dentro de un flex). */
  className?: string
  panelClassName?: string
  /** Render-prop con `close` para que los ítems cierren el panel al elegirse. */
  children: (close: () => void) => ReactNode
}

/**
 * Panel flotante anclado a un botón. Cierra con clic afuera o Escape.
 * Usado por los menús "⋯" y el selector de plan del encabezado.
 */
export default function Popover({
  trigger,
  triggerClassName,
  triggerLabel,
  align = 'right',
  className = '',
  panelClassName = '',
  children,
}: Props) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointer = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const close = () => setOpen(false)

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={triggerClassName}
        aria-label={triggerLabel}
        aria-expanded={open}
      >
        {trigger(open)}
      </button>
      {open && (
        <div
          className={`absolute z-40 mt-2 ${align === 'right' ? 'right-0' : 'left-0'} ${popover} ${panelClassName}`}
        >
          {children(close)}
        </div>
      )}
    </div>
  )
}

/** Ítem de menú estándar para usar dentro de <Popover>. */
export function MenuItem({
  onClick,
  children,
  danger = false,
}: {
  onClick: () => void
  children: ReactNode
  danger?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full text-left px-3 py-2 text-sm rounded-lg hover:bg-surface-soft ${danger ? 'text-error' : 'text-ink'}`}
    >
      {children}
    </button>
  )
}
