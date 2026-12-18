import { useEffect, useState } from 'react'

/** Mismo corte que `md:` de Tailwind (768 px): por debajo se usa la interfaz móvil. */
const MOBILE_QUERY = '(max-width: 767px)'

/**
 * `true` por debajo de `md:`. El valor inicial se lee de forma síncrona para no dibujar
 * primero la interfaz de escritorio y parpadear a la móvil.
 */
export function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState(() => window.matchMedia(MOBILE_QUERY).matches)

  useEffect(() => {
    const mql = window.matchMedia(MOBILE_QUERY)
    const onChange = () => setIsMobile(mql.matches)
    onChange()
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [])

  return isMobile
}
