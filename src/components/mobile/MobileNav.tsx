import type { Tab } from './tabs'

const ITEMS: { tab: Tab; label: string; color: string }[] = [
  { tab: 'plan', label: 'Plan', color: '#1E5E4B' },
  { tab: 'semestre', label: 'Semestre', color: '#5762D5' },
  { tab: 'horario', label: 'Planear', color: '#1E5E4B' },
  { tab: 'manual', label: 'Manual', color: '#1E5E4B' },
]

interface Props {
  tab: Tab
  onSelect: (tab: Tab) => void
  onMore: () => void
}

/**
 * Barra inferior de navegación (móvil). Es el último hijo de la columna raíz de `App`
 * (no `position: fixed`), así que nunca tapa el contenido y no hace falta compensarla.
 * Los colores activos son los mismos que las pestañas de escritorio.
 */
export default function MobileNav({ tab, onSelect, onMore }: Props) {
  return (
    <nav
      aria-label="Navegación principal"
      className="flex-shrink-0 flex border-t border-itam-muted/40 bg-base-bone"
      // Área segura: el indicador de inicio de iOS no debe quedar encima de los botones.
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      {ITEMS.map(({ tab: itemTab, label, color }) => {
        const active = tab === itemTab
        return (
          <button
            key={itemTab}
            onClick={() => onSelect(itemTab)}
            aria-current={active ? 'page' : undefined}
            className="flex-1 min-h-[56px] text-[13px] font-semibold border-t-2"
            style={{
              borderColor: active ? color : 'transparent',
              color: active ? color : 'rgba(13, 59, 46, 0.7)',
            }}
          >
            {label}
          </button>
        )
      })}
      <button
        onClick={onMore}
        aria-haspopup="dialog"
        className="flex-1 min-h-[56px] text-[13px] font-semibold border-t-2 border-transparent"
        style={{ color: 'rgba(13, 59, 46, 0.7)' }}
      >
        Más
      </button>
    </nav>
  )
}
