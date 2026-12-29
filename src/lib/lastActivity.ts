/**
 * Marca de tiempo del último cambio que hizo el alumno en este navegador (cualquier
 * `set` de los stores; solo abrir la página y mirar no la actualiza, porque la
 * rehidratación ocurre antes de suscribirse). Vive en su propia key de LocalStorage, separada
 * de los stores persistidos, porque es solo informativa: alimenta el aviso
 * "Retomamos donde lo dejaste" (`ResumeNotice.tsx`).
 */
const KEY = 'grafitam-last-activity'

function read(): number | null {
  try {
    const value = Number(localStorage.getItem(KEY))
    return Number.isFinite(value) && value > 0 ? value : null
  } catch {
    return null
  }
}

/**
 * Actividad de la visita ANTERIOR. Se lee una sola vez al importar el módulo, antes de
 * que `touchLastActivity` escriba la de esta visita.
 */
export const previousActivityAt: number | null = read()

export function touchLastActivity(): void {
  try {
    localStorage.setItem(KEY, String(Date.now()))
  } catch {
    // Modo incógnito estricto o almacenamiento bloqueado: el aviso solo omite la fecha.
  }
}

/** "hoy a las 18:40", "ayer a las 9:05" o "el 20 de noviembre". */
export function formatLastActivity(timestamp: number, now = Date.now()): string {
  const date = new Date(timestamp)
  const startOfToday = new Date(now)
  startOfToday.setHours(0, 0, 0, 0)
  const time = new Intl.DateTimeFormat('es-MX', { hour: 'numeric', minute: '2-digit' }).format(date)
  if (timestamp >= startOfToday.getTime()) return `hoy a las ${time}`
  if (timestamp >= startOfToday.getTime() - 24 * 60 * 60 * 1000) return `ayer a las ${time}`
  return `el ${new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long' }).format(date)}`
}
