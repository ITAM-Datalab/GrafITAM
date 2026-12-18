import { useEffect, type ReactNode } from 'react'

interface Props {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}

/** Hoja que sube desde abajo (móvil). Se cierra con Escape o tocando el fondo oscuro. */
export default function BottomSheet({ open, onClose, title, children }: Props) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end">
      <button
        aria-label="Cerrar"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 bg-black/40 cursor-default"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative bg-base-bone rounded-t-2xl shadow-lg max-h-[85dvh] overflow-y-auto px-4 pt-3"
        // El área segura evita que el botón de inicio de iOS tape el último control.
        style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom))' }}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-itam-muted/60" aria-hidden />
        <h2 className="text-base font-bold mb-3" style={{ color: '#0D3B2E' }}>
          {title}
        </h2>
        {children}
      </div>
    </div>
  )
}
