/**
 * Clases Tailwind compartidas del rediseño (tokens de DESIGN.md en
 * tailwind.config.js). Una sola fuente para botones/inputs/badges, en vez de
 * repetir estilos inline por componente.
 */

const btnBase =
  'inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors ' +
  'disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40'

/** CTA principal (coral). Usar con moderación: una por vista. */
export const btnPrimary = `${btnBase} h-10 px-5 bg-primary text-white hover:bg-primary-active active:bg-primary-active disabled:bg-primary-disabled disabled:text-muted`

/** Botón crema con borde fino. */
export const btnSecondary = `${btnBase} h-10 px-4 bg-canvas text-ink border border-hairline hover:bg-surface-soft disabled:opacity-50`

/** Variante compacta del secundario (barras de herramientas). */
export const btnSecondarySm = `${btnBase} h-8 px-3 text-[13px] bg-canvas text-ink border border-hairline hover:bg-surface-soft disabled:opacity-50`

/** Botón de solo texto. */
export const btnGhost = `${btnBase} h-8 px-3 text-[13px] text-muted hover:text-ink hover:bg-surface-soft`

/** Botón cuadrado de ícono (menús "⋯", cerrar). */
export const btnIcon =
  'inline-flex items-center justify-center w-8 h-8 rounded-lg text-muted hover:text-ink hover:bg-surface-soft ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40'

/** Input de texto. 16 px en móvil: con menos, Safari hace zoom al enfocarlo. */
export const input =
  'w-full h-10 px-3.5 rounded-lg bg-canvas text-ink text-base md:text-sm placeholder:text-muted-soft border border-hairline ' +
  'focus:outline-none focus:border-primary focus:ring-[3px] focus:ring-primary/15'

/** Select nativo con el mismo look que input. */
export const select =
  'h-9 px-2.5 rounded-lg bg-canvas text-ink text-base md:text-sm border border-hairline ' +
  'focus:outline-none focus:border-primary focus:ring-[3px] focus:ring-primary/15 disabled:opacity-40'

/** Píldora informativa. */
export const badge = 'inline-flex items-center gap-1.5 rounded-full bg-surface-card text-ink text-[12px] font-medium px-3 py-1'

/** Pestaña (category-tab de DESIGN.md). */
export const tab = 'px-3.5 py-2 rounded-lg text-sm font-medium text-muted hover:text-ink transition-colors whitespace-nowrap'
export const tabActive = 'px-3.5 py-2 rounded-lg text-sm font-medium bg-surface-card text-ink whitespace-nowrap'

/** Tarjeta de contenido con borde fino. */
export const card = 'rounded-xl bg-canvas border border-hairline'

/** Etiqueta pequeña en mayúsculas (caption-uppercase). */
export const eyebrow = 'text-[11px] font-medium uppercase tracking-[0.12em] text-muted'

/** Panel flotante (menús y popovers). */
export const popover = 'rounded-xl bg-canvas border border-hairline shadow-[0_8px_24px_rgba(20,20,19,0.10)]'
