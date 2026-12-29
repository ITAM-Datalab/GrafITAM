export interface Clases {
  inicio: string
  fin: string
  /** Asuetos, descansos y suspensiones que caen entre `inicio` y `fin`. */
  sinClases: string[]
  ultimoDiaBaja: string
}

export interface TemporadaFinales {
  /** Slug del periodo, igual que en jsonHorarios/ y jsonExamenes/. */
  slug: string
  label: string
  inicio: string
  fin: string
  /** Solo en los periodos capturados; sin esto no se ofrece el prompt del semestre. */
  clases?: Clases
}

/**
 * Calendario escolar de licenciatura por periodo. `inicio`/`fin` son el primer y último día
 * de exámenes finales (marcados con "F")
 * (sites.google.com/view/direccionescolaritam/servicios-escolares). Son imágenes, así que
 * se capturan a mano: agregar cada año cuando Dirección Escolar publique el siguiente.
 */
export const TEMPORADAS_FINALES: TemporadaFinales[] = [
  { slug: 'primavera_2026_licenciatura', label: 'Primavera 2026', inicio: '2026-05-18', fin: '2026-05-30' },
  { slug: 'verano_2026_licenciatura', label: 'Verano 2026', inicio: '2026-07-25', fin: '2026-07-28' },
  { slug: 'otono_2026_licenciatura', label: 'Otoño 2026', inicio: '2026-12-07', fin: '2026-12-19' },
  {
    slug: 'primavera_2027_licenciatura', label: 'Primavera 2027', inicio: '2027-05-17', fin: '2027-05-29',
    clases: {
      inicio: '2027-01-11', fin: '2027-05-12', ultimoDiaBaja: '2027-04-28',
      sinClases: [
        '2027-02-01', '2027-03-15',
        '2027-03-22', '2027-03-23', '2027-03-24', '2027-03-25', '2027-03-26', '2027-03-27',
        '2027-05-01',
      ],
    },
  },
  {
    slug: 'verano_2027_licenciatura', label: 'Verano 2027', inicio: '2027-07-24', fin: '2027-07-27',
    clases: { inicio: '2027-06-14', fin: '2027-07-23', ultimoDiaBaja: '2027-07-16', sinClases: [] },
  },
  {
    slug: 'otono_2027_licenciatura', label: 'Otoño 2027', inicio: '2027-12-06', fin: '2027-12-18',
    clases: {
      inicio: '2027-08-09', fin: '2027-12-01', ultimoDiaBaja: '2027-11-17',
      sinClases: ['2027-09-16', '2027-09-17', '2027-09-18', '2027-11-01', '2027-11-02', '2027-11-15'],
    },
  },
]
