/** Pestañas de la app. Viven aquí (y no en App.tsx) para que `MobileNav` las importe sin dependencia circular. */
export type Tab = 'welcome' | 'plan' | 'semestre' | 'horario' | 'manual'

/** Las que salen en la navegación (la bienvenida se abre desde el logo). */
export type NavTab = Exclude<Tab, 'welcome'>
