import type { CSSProperties, ReactNode } from 'react'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-lg bg-base-bone shadow-sm p-4">
      <h2 className="text-sm font-semibold mb-2" style={{ color: '#0D3B2E' }}>
        {title}
      </h2>
      <div className="text-xs leading-relaxed space-y-2" style={{ color: '#0D3B2E' }}>
        {children}
      </div>
    </section>
  )
}

function StateRow({ swatch, label, description }: { swatch: CSSProperties; label: string; description: string }) {
  return (
    <div className="flex items-start gap-2">
      <span className="mt-0.5 flex-shrink-0 rounded" style={{ width: 14, height: 14, ...swatch }} />
      <span>
        <strong className="font-semibold">{label}:</strong> {description}
      </span>
    </div>
  )
}

export default function ManualTab() {
  return (
    <div className="h-full overflow-y-auto bg-base-cream">
      <div className="max-w-2xl mx-auto p-4 space-y-3">
        <Section title="¿Qué es GrafItam?">
          <p>
            El plan de estudios de tu carrera, como un grafo: cada materia es una tarjeta y las flechas muestran
            qué prerrequisitos necesita. Marca lo que ya cursaste, planea semestres futuros, y arma tu horario con
            los grupos reales de cada periodo — usa las pestañas <strong className="font-semibold">Plan
            de Estudios</strong>, <strong className="font-semibold">Este semestre</strong> y{' '}
            <strong className="font-semibold">Planear Horario</strong> para moverte entre ellas (en el celular están
            abajo, como Plan, Semestre y Planear).
          </p>
        </Section>

        <Section title="¿Cómo elijo mi plan de estudios?">
          <p>
            Arriba hay un buscador: escribe el nombre de tu carrera, el{' '}
            <strong className="font-semibold">código del plan</strong> (ej. "CDA-B"), tu área de concentración o tu
            generación de ingreso (ej. "ciencia de datos 2021", "actuaria" o "riesgos financieros"). Sin acentos está
            bien. Si tu programa tiene <strong className="font-semibold">áreas de concentración</strong> (ej.
            Actuaría, Economía), cada área sale como un resultado distinto.
          </p>
          <p>
            Para cambiar de generación o de área, vuelve a buscar: el plan que tienes cargado aparece a un lado del
            buscador con su código.
          </p>
          <p>La barra de progreso muestra tus créditos aprobados sobre el total del plan.</p>
        </Section>

        <Section title='¿Qué hace el botón "Disponibles"?'>
          <p>
            Al activarlo, las materias que ya puedes cursar — todos sus prerrequisitos están aprobados, y todavía
            no la marcaste ni como aprobada ni como planeada — se resaltan con borde verde en el grafo. Útil para
            ver de un vistazo qué opciones tienes para el próximo semestre.
          </p>
        </Section>

        <Section title="¿Cómo marco una materia como aprobada, llevando o planeada?">
          <p>
            Cada tarjeta tiene tres botones: <strong className="font-semibold">✓ Aprobada</strong> (ya la
            pasaste), <strong className="font-semibold">◐ Llevando</strong> (la estás cursando y todavía no tienes
            calificación final) y <strong className="font-semibold">→ Planeada</strong> (la quieres meter en un
            semestre futuro). El color de la tarjeta cambia según su estado:
          </p>
          <div className="space-y-1.5 pl-1">
            <StateRow
              swatch={{ background: '#FCFAF8', border: '1px solid #8CA699' }}
              label="Normal"
              description="todavía no la marcaste."
            />
            <StateRow
              swatch={{ background: '#FCFAF8', border: '2px solid #22C55E' }}
              label="Disponible"
              description='con el toggle "Disponibles" activado: ya puedes cursarla (sus prerrequisitos están aprobados).'
            />
            <StateRow
              swatch={{ background: '#FCFAF8', border: '2px dashed #22C55E' }}
              label="Disponible si pasas"
              description='con "Disponibles" activado: la puedes meter siempre que pases lo que estás llevando.'
            />
            <StateRow
              swatch={{ background: '#FCFAF8', border: '2px solid #5762D5' }}
              label="Llevando"
              description="la estás cursando, sin calificación final todavía."
            />
            <StateRow
              swatch={{ background: '#FCFAF8', border: '2px solid #8C5E58' }}
              label="Planeada"
              description="la vas a cursar más adelante."
            />
            <StateRow
              swatch={{ background: '#1E5E4B', border: 'none' }}
              label="Aprobada"
              description="ya la pasaste."
            />
            <StateRow
              swatch={{ background: '#FCFAF8', border: '2px dashed #8C5E58' }}
              label="Error"
              description="hay un problema con su planeación — ver siguiente sección."
            />
          </div>
          <p>
            Cuando te den calificaciones, el botón <strong className="font-semibold">Aprobar las que llevo</strong>{' '}
            (arriba) aprueba de golpe todo lo que tengas en Llevando. Si reprobaste alguna, cámbiala
            antes a Planeada. Puedes dejarla Planeada junto con la materia que le sigue, por si vas a meter
            solicitud de prerrequisitos.
          </p>
        </Section>

        <Section title="¿Cómo veo los prerrequisitos de una materia?">
          <p>
            Pasa el mouse sobre una tarjeta: se resalta toda su cadena (los prerrequisitos que la preceden y lo
            que desbloquea) y se atenúa el resto del grafo.
          </p>
          <p>
            <strong className="font-semibold">En el celular</strong> el plan se muestra como una lista por
            semestre (con el botón <strong className="font-semibold">Grafo</strong> arriba puedes cambiar al
            grafo y volver a <strong className="font-semibold">Lista</strong>). Toca una materia para abrir su
            ficha: ahí ves sus prerrequisitos, correquisitos y lo que desbloquea, y marcas{' '}
            <strong className="font-semibold">Aprobada</strong>, <strong className="font-semibold">Llevando</strong>{' '}
            o <strong className="font-semibold">Planeada</strong>.
          </p>
          <p>
            Dos líneas paralelas ("riel doble") en vez de una flecha significan{' '}
            <strong className="font-semibold">correquisito</strong>: esas dos materias se cursan juntas, en el
            mismo semestre.
          </p>
        </Section>

        <Section title="¿Por qué una flecha se ve punteada?">
          <p>
            Una flecha punteada color rust avisa que, según los datos del plan, una materia está programada en un
            semestre igual o anterior al de uno de sus prerrequisitos — una inconsistencia en el plan de estudios,
            no algo que tú hayas causado, y hoy no hay forma de corregirla desde la app. Repórtala con el botón
            "Reporta un problema" para que la revisemos.
          </p>
        </Section>

        <Section title="¿Cómo armo mi horario de clases?">
          <p>
            En la pestaña <strong className="font-semibold">Planear Horario</strong>, elige el periodo: se cargan
            los grupos publicados por Dirección Escolar de tus materias marcadas como Planeada. Si buscas una materia
            fuera de tu plan (ej. una optativa libre), agrégala con el buscador del sidebar. El buscador también encuentra por
            profesor: escribe su nombre (sin acentos está bien) y salen las materias que da ese periodo; al agregar una,
            sus grupos con ese profesor llevan la etiqueta "Tu profesor".
          </p>
          <p>
            Si dos grupos que elegiste chocan de horario, la fila se marca con "Traslapa con tu selección actual"
            — el aviso aparece desde antes de elegir, no solo después. "Auto-asignar horario sin traslapes" arma
            una combinación válida por ti.
          </p>
          <p>
            Puedes guardar varias combinaciones con nombre (ej. "Opción 1", "Opción 2"... útil si un grupo se
            cierra y necesitas rearmar sin perder la anterior) y renombrar, duplicar o eliminar cada una desde la
            barra de opciones. "Descargar horario (Excel)" exporta todas tus opciones guardadas, una por hoja.
          </p>
          <p>
            La pestaña <strong className="font-semibold">Este semestre</strong> es el horario del semestre que estás
            cursando: lista tus materias marcadas como Llevando.
            Si ya te inscribiste con una de tus opciones, usa "Llevar este horario": copia sus grupos a Este semestre y
            marca esas materias como Llevando; la opción se queda como estaba. Este semestre tiene su propio periodo:
            elige en él el que estás cursando.
          </p>
          <p>
            En Este semestre, junto al botón de Excel, "Copiar prompt del semestre" copia un texto para pedirle a una
            IA que agregue a tu calendario tus clases de cada semana (sin asuetos ni puentes), el último día de baja y
            los finales publicados. Aparece cuando ya elegiste grupos de un periodo con calendario capturado.
          </p>
          <p>
            "Limpiar horario" borra todas las opciones guardadas del periodo activo (no se puede deshacer; Este semestre no se toca) — es
            distinto de "Reiniciar", ver abajo.
          </p>
        </Section>

        <Section title='¿Qué significa "Cambió tu horario"?'>
          <p>
            Que Dirección Escolar modificó un grupo que tenías elegido: hora, días, salón o profesor, o que ya no
            aparece. El aviso muestra cómo estaba y cómo está ahora. "Entendido" lo quita; no cambia tu selección.
          </p>
          <p>Debajo del periodo se muestra la fecha de los datos.</p>
        </Section>

        <Section title="¿Dónde veo mis exámenes finales?">
          <p>
            Debajo del calendario, en Este semestre y en Planear Horario, salen fecha, hora y salón de los grupos
            elegidos, y se marca si dos caen al mismo tiempo. Solo aparecen en los periodos para los que Dirección
            Escolar ya publicó el calendario de exámenes.
          </p>
          <p>
            En temporada de finales, y hasta dos días después, Este semestre muestra arriba del horario los exámenes
            de sus materias: los que ya pasaron se ven atenuados y el siguiente va
            resaltado. "Copiar prompt para mi calendario" copia un texto para pedirle a una IA que agregue los eventos.
          </p>
        </Section>

        <Section title="¿Se guarda mi progreso?">
          <p>
            Sí, automáticamente en este navegador — no hace falta guardar nada a mano. Si cambias de navegador,
            de dispositivo, o borras los datos de navegación, no vas a ver tu progreso ahí: vive solo en este
            navegador.
          </p>
        </Section>

        <Section title='¿Qué hace el botón "Reiniciar"?'>
          <p>
            Está en el encabezado (en el celular, "Reiniciar plan" dentro de Más). Borra todas las aprobaciones y planeaciones del plan de estudios activo (no se puede deshacer). No
            afecta tu horario guardado — son independientes, así que si también quieres empezar de cero ahí, usa
            "Limpiar horario" en la pestaña Planear Horario.
          </p>
        </Section>

        <Section title="No encuentro mi materia, grupo o plan — ¿qué hago?">
          <p>
            Usa el botón "Reporta un problema" (junto a las pestañas; en el celular, "Reportar un problema" dentro de Más), llena el formulario y da clic en
            "Enviar reporte": va directo a revisión, sin necesitar cuenta de Google ni de GitHub. Si el envío
            falla, aparece la opción de reportarlo por Google Form en su lugar.
          </p>
          <p>
            Los datos se extraen automáticamente de los PDFs oficiales del ITAM, así que ocasionalmente puede
            faltar alguna materia o prerrequisito — repórtalo y lo corregimos.
          </p>
        </Section>
      </div>
    </div>
  )
}
