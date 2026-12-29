import type { CSSProperties, ReactNode } from 'react'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl bg-surface-card p-5 md:p-6">
      <h2 className="font-serif text-[22px] md:text-2xl leading-tight text-ink mb-3">{title}</h2>
      <div className="text-sm leading-relaxed text-body space-y-2.5">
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
        <strong className="font-semibold text-ink">{label}:</strong> {description}
      </span>
    </div>
  )
}

export default function ManualTab() {
  return (
    <div className="h-full overflow-y-auto bg-canvas">
      <div className="max-w-2xl mx-auto px-4 py-8 md:py-12 space-y-4">
        <h1 className="font-serif text-4xl md:text-5xl leading-tight tracking-[-0.02em] text-ink mb-2">Ayuda</h1>
        <Section title="¿Qué es PlanITAM?">
          <p>
            El plan de estudios de tu carrera, como un grafo: cada materia es una tarjeta y las flechas muestran
            qué prerrequisitos necesita. Marca lo que ya cursaste, planea semestres futuros, y arma tu horario con
            los grupos reales de cada periodo — usa las pestañas <strong className="font-semibold">Plan
            de estudios</strong>, <strong className="font-semibold">Este semestre</strong> y{' '}
            <strong className="font-semibold">Planear horario</strong> para moverte entre ellas (en el celular están
            abajo, como Plan, Semestre y Planear).
          </p>
        </Section>

        <Section title="¿Cómo elijo mi plan de estudios?">
          <p>
            En la pantalla de inicio hay dos buscadores: <strong className="font-semibold">Carrera</strong>, si
            estudias una sola licenciatura (ej. "actuaria"), y <strong className="font-semibold">Plan conjunto</strong>,
            si estudias dos licenciaturas a la vez (ej. "economía y ciencia política"). Puedes escribir también un
            área de concentración, tu generación de ingreso o el código del plan (ej. "riesgos financieros", "2019" o
            "CDA-B") y elegir tu plan de la lista.
          </p>
          <p>
            Para cambiar de plan después, da clic en el nombre de tu carrera, arriba.
          </p>
          <p>
            Algunas carreras (Actuaría, Economía, Economía y Dirección Financiera, y Ciencia de Datos y Economía)
            tienen <strong className="font-semibold">áreas de concentración</strong>: la especialidad que eliges
            dentro de tu carrera, como Finanzas o Seguros. Al elegir una de esas carreras te preguntamos tu área. Los
            primeros semestres son iguales en todas las áreas, así que si todavía no la eliges puedes empezar con
            cualquiera y cambiarla después (en el nombre de tu carrera, arriba) sin perder lo que
            marcaste en esos semestres.
          </p>
          <p>
            En la pestaña Plan de estudios, la barra de progreso muestra tus créditos aprobados sobre el total del
            plan.
          </p>
        </Section>

        <Section title='¿Qué hace "Resaltar las que ya puedo cursar"?'>
          <p>
            Al activarlo, las materias que ya puedes cursar — todos sus prerrequisitos están aprobados, y todavía
            no las marcaste — se resaltan con borde verde. Con borde verde punteado salen las que podrás meter si
            pasas lo que estás llevando. Útil para ver de un vistazo qué opciones tienes para el próximo semestre.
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
              description='con "Resaltar las que ya puedo cursar" activado: ya puedes cursarla (sus prerrequisitos están aprobados).'
            />
            <StateRow
              swatch={{ background: '#FCFAF8', border: '2px dashed #22C55E' }}
              label="Disponible si pasas"
              description="la puedes meter siempre que pases lo que estás llevando."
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
            Cuando te den calificaciones, <strong className="font-semibold">Aprobar las que llevo</strong> aprueba de
            golpe todo lo que tengas en Llevando. Si reprobaste alguna, cámbiala antes a Planeada. Puedes dejarla
            Planeada junto con la materia que le sigue, por si vas a meter solicitud de prerrequisitos.
          </p>
        </Section>

        <Section title="¿Cómo veo los prerrequisitos de una materia?">
          <p>
            Pasa el mouse sobre una tarjeta: se resalta toda su cadena (los prerrequisitos que la preceden y lo
            que desbloquea) y se atenúa el resto del grafo.
          </p>
          <p>
            Para dejarla fija, haz clic en la tarjeta: se abre un recuadro con lo que
            necesitas antes, lo que se lleva junto con ella y lo que desbloquea. Da clic en cualquiera de esas
            materias para ir a ella. Para quitarla, da clic en el fondo del plan, en la ✕ o presiona Esc.
          </p>
          <p>
            <strong className="font-semibold">En el celular</strong> el plan se muestra como una lista por semestre
            (con el botón <strong className="font-semibold">Grafo</strong> cambias al mapa). Toca una materia para
            abrir su ficha: ahí ves sus prerrequisitos, correquisitos y lo que desbloquea, y la marcas.
          </p>
          <p>
            Arriba de cada columna dice de qué semestre es, cuántas materias tiene y cuántos créditos suman.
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
            "Reportar problema" para que la revisemos.
          </p>
        </Section>

        <Section title="¿Cómo armo mi horario de clases?">
          <p>
            Marca con <strong className="font-semibold">→ Planeada</strong> las materias que vas a llevar y da clic
            en <strong className="font-semibold">Armar mi horario</strong>. En la pestaña{' '}
            <strong className="font-semibold">Planear horario</strong> verás esas materias con los grupos
            publicados por Dirección Escolar (arriba se indica el periodo y la fecha de los datos). Si buscas una
            materia fuera de tu plan (ej. una optativa libre), agrégala con el buscador. También encuentra por
            profesor: escribe su nombre y salen las materias que da ese periodo; al agregar una, sus grupos llevan la
            etiqueta &quot;Tu profesor&quot;.
          </p>
          <p>
            Tu horario se muestra igual que en tu <strong className="font-semibold">tira de materias</strong> del
            ITAM: una tabla por medias horas con la clave y el grupo de cada materia (ej. ADM-15532-003). Si
            prefieres verlo como calendario de bloques, cámbialo arriba de la tabla.
          </p>
          <p>
            Abre una materia para ver sus grupos. Al pasar el mouse por un grupo, el horario te muestra cómo
            quedaría (con borde punteado); si choca con algo que ya elegiste, te dice con qué materia — el aviso
            aparece desde antes de elegir. Al hacer clic en una materia del horario se abre en la lista.
          </p>
          <p>
            <strong className="font-semibold">&quot;Auto-completar mi horario&quot;</strong> elige grupos sin
            traslapes para las materias que te faltan, sin cambiar los que escogiste a mano. Si dos de tus materias
            chocan, el botón cambia a <strong className="font-semibold">&quot;Arreglar choques y
            completar&quot;</strong>: mueve las demás para que quepan y, si las que chocan las escogiste tú, conserva
            la última. El aviso te dice qué cambió. Si no te convence el
            resultado, usa <strong className="font-semibold">&quot;Deshacer&quot;</strong> en el aviso que aparece.
          </p>
          <p>
            En <strong className="font-semibold">Preferencias del horario</strong> puedes pedir ir menos días, evitar
            horas muertas o tener clases solo en un rango de horas (ej. de 9:00 a 14:00), y decir qué tanto te importa
            cada una. El auto-completar las usa para escoger entre los grupos posibles, pero nunca deja fuera una
            materia por cumplirlas. Con <strong className="font-semibold">&quot;Generar horario con estas
            preferencias&quot;</strong> se arma todo de nuevo desde cero. Teoría y laboratorio siempre quedan en el
            mismo grupo. Ahí mismo hay un enlace a MisProfesores.com (sitio externo, no relacionado con el ITAM) por si
            quieres ver cómo califican otros alumnos a los profesores antes de elegir grupo.
          </p>
          <p>
            Si hay un profesor o un grupo que no quieres, abre la materia y pícale a{' '}
            <strong className="font-semibold">&quot;No usar&quot;</strong> en ese grupo: ni el auto-completar ni el
            generador lo van a tomar en cuenta. Puedes hacerlo antes o después de generar; si ya tenías ese grupo, la
            materia queda libre y con <strong className="font-semibold">&quot;Auto-completar&quot;</strong> se busca
            otro sin mover lo demás. Con <strong className="font-semibold">&quot;Quitar todos&quot;</strong> empiezas
            de cero y dejas solo los que sí quieres.
          </p>
          <p>
            Abajo del calendario verás tus créditos, horas por semana y los CRNs listos para inscribirte:{' '}
            <strong className="font-semibold">&quot;Copiar CRNs&quot;</strong> los copia todos de un jalón y{' '}
            <strong className="font-semibold">&quot;Descargar Excel&quot;</strong> exporta todas tus opciones
            guardadas, una por hoja.
          </p>
          <p>
            Puedes guardar varias combinaciones ("Opción 1", "+ Otra opción"... útil si un grupo se cierra y
            necesitas rearmar sin perder la anterior). En el menú <strong className="font-semibold">⋯</strong> puedes
            renombrar, duplicar, eliminar o rehacer el horario desde cero, y{' '}
            <strong className="font-semibold">&quot;Limpiar todo el periodo&quot;</strong> borra todas las opciones
            guardadas del periodo (no se puede deshacer; Este semestre no se toca) — es distinto de "Reiniciar plan",
            ver abajo.
          </p>
        </Section>

        <Section title='¿Para qué es "Este semestre"?'>
          <p>
            Es el horario del semestre que estás cursando: lista tus materias marcadas como Llevando y tiene su propio
            periodo. Si ya te inscribiste con una de tus opciones, usa{' '}
            <strong className="font-semibold">&quot;Llevar este horario&quot;</strong> en Planear horario: copia sus
            grupos a Este semestre y marca esas materias como Llevando. La opción se queda como estaba.
          </p>
          <p>
            Ahí mismo, <strong className="font-semibold">&quot;Copiar prompt del semestre&quot;</strong> copia un texto
            para pedirle a una IA que agregue a tu calendario tus clases de cada semana (sin asuetos ni puentes), el
            último día de baja y los finales publicados. Aparece cuando ya elegiste grupos de un periodo con calendario
            capturado.
          </p>
        </Section>

        <Section title='¿Qué significa "Cambió tu horario"?'>
          <p>
            Que Dirección Escolar modificó un grupo que tenías elegido (hora, días, salón o profesor) o que ya no
            aparece. El aviso muestra cómo estaba y cómo está ahora. &quot;Entendido&quot; lo quita; no cambia tu
            selección.
          </p>
        </Section>

        <Section title="¿Dónde veo mis exámenes finales?">
          <p>
            Debajo del horario, en Planear horario, salen fecha, hora y salón de los grupos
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
          <p>
            Cada vez que vuelves a abrir la página aparece el aviso{' '}
            <strong className="font-semibold">&quot;Retomamos donde lo dejaste&quot;</strong> con lo que se
            recuperó: tu plan, cuántas materias marcaste y tu horario. Si prefieres empezar de nuevo, usa{' '}
            <strong className="font-semibold">&quot;Empezar de cero&quot;</strong> en ese mismo aviso: borra todo lo
            guardado (tu carrera, tus materias y tus horarios) y te regresa a la pantalla de inicio.
          </p>
        </Section>

        <Section title='¿Qué hace "Reiniciar plan"?'>
          <p>
            Está en el menú <strong className="font-semibold">⋯</strong> de la pestaña Plan de estudios (en el
            celular, dentro de Más). Borra todo lo que marcaste en el plan de estudios activo (no se puede deshacer). No afecta tu
            horario guardado — son independientes, así que si también quieres empezar de cero ahí, usa "Limpiar
            todo el periodo" en el menú ⋯ de Planear horario.
          </p>
        </Section>

        <Section title="No encuentro mi materia, grupo o plan — ¿qué hago?">
          <p>
            Usa el botón "Reportar problema" (arriba a la derecha; en el celular, dentro de Más), llena el formulario y da clic en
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
