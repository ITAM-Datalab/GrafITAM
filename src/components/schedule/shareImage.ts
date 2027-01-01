export type ShareResult = 'copied' | 'shared' | 'downloaded' | 'cancelled'

/**
 * Copia el PNG al portapapeles; si el navegador no deja, abre el menú de compartir
 * y, como último recurso, lo descarga.
 *
 * Recibe una promesa y no el Blob: Safari exige llamar a `clipboard.write` en el
 * mismo toque del usuario, antes de que la imagen termine de generarse.
 */
export async function copyImage(image: Promise<Blob>, filename: string): Promise<ShareResult> {
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': image })])
    return 'copied'
  } catch {
    // Sin soporte o sin permiso: se intenta lo siguiente.
  }

  const blob = await image
  const file = new File([blob], filename, { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return 'shared'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
    }
  }

  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return 'downloaded'
}
