/**
 * Periodo con el que abre la app. Respeta el que eligió el usuario, salvo que ya no
 * exista o que se haya publicado un periodo nuevo (cambió el default) desde su última visita.
 * `slugs` viene en orden de publicación: el último es el default.
 */
export function resolvePeriodoInicial(
  guardado: string | null,
  defaultVisto: string | undefined,
  slugs: string[],
): string | null {
  const actual = slugs[slugs.length - 1] ?? null
  if (!guardado || !slugs.includes(guardado) || defaultVisto !== actual) return actual
  return guardado
}
