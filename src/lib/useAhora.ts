import { useEffect, useState } from 'react'
import { ahoraEnMexico } from '../algorithms/finals'

/** Solo en dev: `?hoy=2026-12-10` o `?hoy=2026-12-10T15:00` simula la fecha. */
function simulado(): string | null {
  if (!import.meta.env.DEV) return null
  const hoy = new URLSearchParams(window.location.search).get('hoy')
  if (!hoy) return null
  return hoy.includes('T') ? hoy : `${hoy}T08:00`
}

/** Hora de Ciudad de México, actualizada cada minuto. */
export function useAhora(): string {
  const leer = () => simulado() ?? ahoraEnMexico(new Date())
  const [ahora, setAhora] = useState(leer)
  useEffect(() => {
    const id = window.setInterval(() => setAhora(leer()), 60_000)
    return () => window.clearInterval(id)
  }, [])
  return ahora
}
