import type { NavTab, Tab } from './tabs'

const ITEMS: { tab: NavTab; label: string }[] = [
  { tab: 'plan', label: 'Plan' },
  { tab: 'semestre', label: 'Semestre' },
  { tab: 'horario', label: 'Planear' },
  { tab: 'manual', label: 'Ayuda' },
]

const ITEM = 'flex-1 min-h-[56px] text-[13px] font-medium border-t-2'

interface Props {
  tab: Tab
  onSelect: (tab: NavTab) => void
  onMore: () => void
}

/**
 * Barra inferior de navegación (móvil). Es el último hijo de la columna raíz de `App`
 * (no `position: fixed`), así que nunca tapa el contenido y no hace falta compensarla.
 */
export default function MobileNav({ tab, onSelect, onMore }: Props) {
  return (
    <nav
      aria-label="Navegación principal"
      className="flex-shrink-0 flex border-t border-hairline bg-canvas"
      // Área segura: el indicador de inicio de iOS no debe quedar encima de los botones.
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      {ITEMS.map(({ tab: itemTab, label }) => {
        const active = tab === itemTab
        return (
          <button
            key={itemTab}
            onClick={() => onSelect(itemTab)}
            aria-current={active ? 'page' : undefined}
            className={`${ITEM} ${active ? 'border-primary text-primary-active' : 'border-transparent text-muted'}`}
          >
            {label}
          </button>
        )
      })}
      <button
        onClick={onMore}
        aria-haspopup="dialog"
        className={`${ITEM} border-transparent text-muted`}
      >
        Más
      </button>
    </nav>
  )
}
