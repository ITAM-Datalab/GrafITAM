import { useState } from 'react'

/**
 * Botón "Copiar prompt del semestre" y el texto desplegable. Regresa dos hijos para un
 * contenedor `flex flex-wrap`: el botón comparte renglón con el de Excel y el resto va debajo.
 */
export default function SemesterPrompt({ prompt }: { prompt: string }) {
  const [copiado, setCopiado] = useState<{ texto: string; ok: boolean } | null>(null)
  // Si el horario cambia, lo copiado ya no corresponde.
  const estado = copiado?.texto === prompt ? copiado : null

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(prompt)
      setCopiado({ texto: prompt, ok: true })
    } catch {
      setCopiado({ texto: prompt, ok: false })
    }
  }

  return (
    <>
      <button
        onClick={copiar}
        className="flex-1 text-xs font-semibold rounded px-3 py-2 border"
        style={{ borderColor: '#1E5E4B', color: '#1E5E4B' }}
      >
        {estado?.ok ? '✓ Prompt copiado' : 'Copiar prompt del semestre'}
      </button>
      <div className="w-full text-xs text-itam-dark">
        {estado && !estado.ok && <p>No se pudo copiar: abre "Ver prompt" y cópialo a mano.</p>}
        <details>
          <summary className="cursor-pointer">Ver prompt</summary>
          <p className="mt-1 opacity-70">
            Pégalo en una IA conectada a tu calendario para agregar clases, fecha de baja y finales.
          </p>
          <pre className="mt-1 whitespace-pre-wrap select-all rounded border border-itam-muted/50 p-2 text-[11px]">
            {prompt}
          </pre>
        </details>
      </div>
    </>
  )
}
