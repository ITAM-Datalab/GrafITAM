import PlanSearchBar from './PlanSearchBar'
import { buildPlanFilename, type PlanKind } from '../data/planIndex'
import { useCurriculumStore } from '../store/curriculumStore'
import { eyebrow } from './ui/styles'
import illustration from '../assets/bg-desktop.png'
import datalabLogo from '../assets/datalab-logo.png'

interface Props {
  onPlanSelected: () => void
}

const STEPS = [
  {
    n: '1',
    title: 'Elige tu carrera',
    body: 'Busca tu carrera y tu generación de ingreso. Verás todas tus materias como un mapa, con sus prerrequisitos.',
  },
  {
    n: '2',
    title: 'Marca tu avance',
    body: 'Indica qué materias ya aprobaste, cuáles estás llevando y cuáles quieres llevar después. Te decimos cuáles ya puedes cursar.',
  },
  {
    n: '3',
    title: 'Arma tu horario',
    body: 'Elige grupos con los horarios reales del ITAM, sin traslapes, y copia tus CRNs listos para inscribirte.',
  },
]

const SEARCHES: { kind: PlanKind; label: string; hint: string; placeholder: string }[] = [
  {
    kind: 'individual',
    label: 'Carrera',
    hint: 'Una sola licenciatura',
    placeholder: 'Ej. economía, actuaría, derecho…',
  },
  {
    kind: 'conjunto',
    label: 'Plan conjunto',
    hint: 'Dos licenciaturas a la vez',
    placeholder: 'Ej. economía y ciencia política…',
  },
]

/** Pantalla de entrada: se muestra mientras no hay plan de estudios elegido. */
export default function WelcomeScreen({ onPlanSelected }: Props) {
  const switchPlan = useCurriculumStore((s) => s.switchPlan)

  return (
    <div className="h-full overflow-y-auto bg-canvas">
      <div className="max-w-5xl mx-auto px-4 md:px-8 pt-10 md:pt-16 pb-16">
        <section className="text-center max-w-3xl mx-auto">
          <a
            href="https://github.com/ITAM-Datalab"
            target="_blank"
            rel="noopener noreferrer"
            title="Proyecto del Data Lab del ITAM"
            className={`${eyebrow} inline-flex items-center gap-2 rounded-lg hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40`}
          >
            <img src={datalabLogo} alt="" aria-hidden className="h-6 w-6" />
            ITAM · Data Lab
          </a>
          <h1 className="mt-4 font-serif font-medium text-ink text-[40px] leading-[1.08] tracking-[-0.02em] md:text-[60px]">
            Tu carrera en un mapa.
            <br />
            Tu semestre, sin traslapes.
          </h1>
          <p className="mt-5 max-w-2xl mx-auto text-base md:text-lg leading-relaxed text-body">
            Ve todas las materias de tu plan y lo que cada una desbloquea, marca tu avance y arma tu horario con los
            grupos reales de este periodo.
          </p>

          {/* Dos buscadores: con uno solo, cada carrera salía mezclada con sus ~60 planes conjuntos. */}
          <div className="mt-8 grid gap-5 md:grid-cols-2 text-left">
            {SEARCHES.map((search) => (
              <div key={search.kind}>
                <div className="flex items-baseline justify-between gap-2 mb-2">
                  <span className="text-[15px] font-medium text-ink">{search.label}</span>
                  <span className="text-[12px] text-muted">{search.hint}</span>
                </div>
                <PlanSearchBar
                  size="lg"
                  kind={search.kind}
                  placeholder={search.placeholder}
                  onSelect={(meta) => {
                    switchPlan(buildPlanFilename(meta.program, meta.letter, meta.area))
                    onPlanSelected()
                  }}
                />
              </div>
            ))}
          </div>
          <p className="mt-3 text-[13px] text-muted">
            Sin cuentas ni contraseñas: tu avance se guarda solo en este navegador.
          </p>
        </section>

        <img
          src={illustration}
          alt=""
          aria-hidden
          className="mt-10 md:mt-12 w-full h-auto rounded-2xl select-none pointer-events-none"
        />

        <section className="mt-8 grid gap-4 md:grid-cols-3">
          {STEPS.map((step) => (
            <div key={step.n} className="rounded-xl bg-surface-card p-6">
              <div className="font-serif text-[32px] leading-none text-primary">{step.n}</div>
              <h2 className="mt-3 text-lg font-medium text-ink">{step.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-body">{step.body}</p>
            </div>
          ))}
        </section>
      </div>
    </div>
  )
}
