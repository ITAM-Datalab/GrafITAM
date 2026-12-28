/**
 * Importa horarios de una fuente PROVISIONAL a jsonHorarios/, para cuando la consulta pública
 * del ITAM no está disponible. Uso (a mano, no corre en GitHub Actions):
 *
 *   node scripts/importar_horarios.mjs https://horariositam.com/js/datos/datos_index.js
 *   node scripts/importar_horarios.mjs ruta/a/datos_index.js
 *
 * - El archivo es JavaScript ajeno: se lee como texto y solo se extraen valores con JSON.parse.
 *   Nunca se ejecuta. Lo que no tenga la forma esperada se descarta y se reporta.
 * - La fuente no trae CRN: se pone "SIN-CRN-{grupo}" (ver src/algorithms/provisionalCrn.ts).
 * - La fuente separa los laboratorios en una clave aparte ("COM-11114-LAB", grupo "001L"); aquí
 *   se regresan a su materia y grupo, que es como los entrega el ITAM.
 * - No importa las calificaciones de MisProfesores que también vienen en el archivo.
 * - Nunca reemplaza un periodo que ya tenga datos oficiales.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'jsonHorarios')
const FUENTE = { nombre: 'horariositam.com', url: 'https://horariositam.com/' }
const DIAS = ['LU', 'MA', 'MI', 'JU', 'VI', 'SA']

/** Extrae `let {nombre}="..."` del texto. */
function readString(src, nombre) {
  const m = src.match(new RegExp(`^let ${nombre}=("(?:[^"\\\\]|\\\\.)*")`, 'm'))
  return m ? JSON.parse(m[1]) : null
}

/** Extrae `let {nombre}={...}` contando llaves (respetando las que van dentro de textos). */
function readObject(src, nombre) {
  const at = src.indexOf(`let ${nombre}={`)
  if (at < 0) return null
  const start = src.indexOf('{', at)
  let depth = 0
  let inString = false
  for (let i = start; i < src.length; i++) {
    const c = src[i]
    if (inString) {
      if (c === '\\') i++
      else if (c === '"') inString = false
    } else if (c === '"') inString = true
    else if (c === '{') depth++
    else if (c === '}' && --depth === 0) return JSON.parse(src.slice(start, i + 1))
  }
  return null
}

const text = (v) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 160) : '')

function slugify(label) {
  return label
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
}

export function convertir(clases) {
  const data = {}
  const descartadas = []
  let labs = 0
  const entradas = Object.entries(clases).sort(([a], [b]) => a.localeCompare(b)) // la teoría antes que su -LAB
  for (const [claveFuente, materia] of entradas) {
    const m = claveFuente.match(/^([A-Z]{2,4}-\d{5})(-LAB)?$/)
    if (!m) {
      descartadas.push(`${claveFuente}: clave no reconocida`)
      continue
    }
    const [, courseId, esLab] = m
    for (const g of materia.grupos ?? []) {
      const grupo = text(g.grupo).match(/^(\d{1,3})L?$/)?.[1]
      const horario = text(g.horario)
      const dias = Array.isArray(g.dias) ? DIAS.filter((d) => g.dias.includes(d)) : []
      const [inicio, fin] = horario.split('-')
      const horarioOk = /^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/.test(horario) && inicio < fin
      if (!grupo || !horarioOk || dias.length === 0 || dias.length !== g.dias.length) {
        descartadas.push(`${claveFuente} grupo ${text(g.grupo)}: ${horario || 'sin horario'} ${dias.join(' ') || 'sin días'}`)
        continue
      }
      if (esLab) labs++
      ;(data[courseId] ??= []).push({
        campus: text(g.campus),
        crn: `SIN-CRN-${grupo}`,
        dias: dias.join(' '),
        grupo,
        horario,
        nombre: text(g.nombre).replace(`${courseId}-`, '').replace(/-LAB$/, ''),
        profesor: text(g.profesor),
        salon: text(g.salon),
      })
    }
  }
  return { data, descartadas, labs }
}

async function main() {
  const origen = process.argv[2]
  if (!origen) throw new Error('Falta la dirección o el archivo a importar.')
  let src
  if (/^https:\/\//.test(origen)) {
    const res = await fetch(origen, { signal: AbortSignal.timeout(60_000) })
    if (!res.ok) throw new Error(`La fuente respondió ${res.status}`)
    src = await res.text()
  } else {
    src = fs.readFileSync(origen, 'utf8')
  }

  const label = readString(src, 'periodo')
  const clases = readObject(src, 'clases')
  const actualizado = Number(readString(src, 'actualizado'))
  if (!label || !/LICENCIATURA/i.test(label) || !clases || !Number.isFinite(actualizado)) {
    throw new Error('El archivo no tiene la forma esperada (periodo, clases, actualizado).')
  }

  const { data, descartadas, labs } = convertir(clases)
  const materias = Object.keys(data).length
  if (materias < 100) throw new Error(`Solo se reconocieron ${materias} materias; no se escribe nada.`)

  const slug = slugify(label)
  const indexPath = path.join(OUT_DIR, 'index.json')
  const index = JSON.parse(fs.readFileSync(indexPath, 'utf8'))
  const actual = index.find((p) => p.slug === slug)
  if (actual && !actual.provisional) {
    throw new Error(`${label} ya tiene datos oficiales; no se reemplaza con una fuente provisional.`)
  }

  const entry = {
    slug,
    label,
    sCode: readString(src, 'sGrace') ?? '',
    scrapedAt: new Date(actualizado).toISOString(),
    materiasConGrupos: materias,
    provisional: true,
    fuente: FUENTE,
  }
  const ordenado = Object.fromEntries(Object.entries(data).sort(([a], [b]) => (a < b ? -1 : 1)))
  fs.writeFileSync(path.join(OUT_DIR, `${slug}.json`), JSON.stringify(ordenado, null, 2))
  fs.writeFileSync(indexPath, JSON.stringify([...index.filter((p) => p.slug !== slug), entry], null, 2))

  const filas = Object.values(data).flat()
  const grupos = Object.values(data).reduce((n, rows) => n + new Set(rows.map((r) => r.crn)).size, 0)
  console.log(`${label} (${entry.scrapedAt})`)
  console.log(`  ${materias} materias, ${grupos} grupos, ${filas.length} sesiones (${labs} de laboratorio)`)
  console.log(`  sin profesor: ${filas.filter((f) => !f.profesor).length} · sin salón: ${filas.filter((f) => !f.salon).length}`)
  console.log(`  descartadas: ${descartadas.length}${descartadas.length ? '\n    ' + descartadas.slice(0, 10).join('\n    ') : ''}`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(`No se importó nada: ${e.message}`)
    process.exit(1)
  })
}
