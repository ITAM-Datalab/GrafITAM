import { buildImageModel, type ImageBlock } from '../../algorithms/scheduleImage'
import type { ScheduleGroup } from '../../types/schedule'
import { getCourseColor } from './coursePalette'
import { formatHorario } from './format'

// Medidas en px lógicos; el PNG sale al doble para que se vea nítido al hacer zoom.
const SCALE = 2
const WIDTH = 720
const PAD = 16
const TITLE_H = 44
const HEADER_H = 32
const HOUR_COL = 48
const HOUR_H = 80

const DAY_NAMES: Record<string, string> = {
  LU: 'Lunes',
  MA: 'Martes',
  MI: 'Miércoles',
  JU: 'Jueves',
  VI: 'Viernes',
  SA: 'Sábado',
}
// Mismos tokens que tailwind.config.js.
const CANVAS = '#faf9f5'
const INK = '#141413'
const BODY = '#3d3d3a'
const MUTED = '#6c6a64'
const HAIRLINE = '#e6dfd8'
const SANS = 'Inter, -apple-system, sans-serif'
const SERIF = '"Cormorant Garamond", Georgia, serif'

interface Options {
  /** Filas seleccionadas (una o más por materia). */
  groups: ScheduleGroup[]
  orderedCourseIds: string[]
  courseNames: Record<string, string>
  title: string
}

/** Parte `text` en renglones que quepan en `maxWidth`; recorta con "…" lo que sobre. */
function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line)
      line = word
    } else {
      line = next
    }
  }
  lines.push(line)
  const truncated = lines.length > maxLines
  return lines.slice(0, maxLines).map((l, i) => {
    let out = truncated && i === maxLines - 1 ? `${l}…` : l
    while (out.length > 1 && ctx.measureText(out).width > maxWidth) out = `${out.slice(0, -2)}…`
    return out
  })
}

function drawBlock(
  ctx: CanvasRenderingContext2D,
  block: ImageBlock,
  box: { x: number; y: number; w: number; h: number },
  color: { bg: string; tint: string },
  nombre: string,
) {
  const { x, y, w, h } = box
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, w, h)
  ctx.clip()
  ctx.fillStyle = color.tint
  ctx.fillRect(x, y, w, h)
  ctx.fillStyle = color.bg
  ctx.fillRect(x, y, 4, h)

  const textX = x + 9
  const textW = w - 13
  const detail = [formatHorario(block.horario), block.salon].filter(Boolean)
  // Renglones del nombre que caben dejando lugar para la hora y el salón.
  const nameLines = Math.max(1, Math.min(4, Math.floor((h - 8 - detail.length * 13) / 14)))
  let textY = y + 5

  ctx.fillStyle = INK
  ctx.font = `600 12px ${SANS}`
  for (const line of wrap(ctx, nombre, textW, nameLines)) {
    ctx.fillText(line, textX, textY)
    textY += 14
  }
  ctx.fillStyle = BODY
  ctx.font = `400 11px ${SANS}`
  for (const line of detail) {
    ctx.fillText(wrap(ctx, line, textW, 1)[0], textX, textY + 1)
    textY += 13
  }
  ctx.restore()
}

/** Dibuja el horario completo, estilo Calendario, y lo regresa como PNG. */
export async function renderScheduleImage({ groups, orderedCourseIds, courseNames, title }: Options): Promise<Blob> {
  await document.fonts?.ready
  const { startHour, endHour, dias, blocks } = buildImageModel(groups)
  const gridTop = PAD + TITLE_H + HEADER_H
  const height = gridTop + (endHour - startHour) * HOUR_H + PAD
  const colW = (WIDTH - PAD * 2 - HOUR_COL) / dias.length
  const colX = (i: number) => PAD + HOUR_COL + i * colW
  const rowY = (minutes: number) => gridTop + ((minutes - startHour * 60) / 60) * HOUR_H

  const canvas = document.createElement('canvas')
  canvas.width = WIDTH * SCALE
  canvas.height = height * SCALE
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas no disponible')
  ctx.scale(SCALE, SCALE)
  ctx.textBaseline = 'top'

  ctx.fillStyle = CANVAS
  ctx.fillRect(0, 0, WIDTH, height)
  ctx.fillStyle = INK
  ctx.font = `600 24px ${SERIF}`
  ctx.fillText(title, PAD, PAD + 6)

  ctx.font = `500 13px ${SANS}`
  ctx.textAlign = 'center'
  dias.forEach((dia, i) => ctx.fillText(DAY_NAMES[dia], colX(i) + colW / 2, PAD + TITLE_H + 8))

  ctx.fillStyle = HAIRLINE
  for (let hour = startHour; hour <= endHour; hour++) ctx.fillRect(PAD, rowY(hour * 60), WIDTH - PAD * 2, 1)
  for (let i = 0; i <= dias.length; i++) {
    ctx.fillRect(Math.min(colX(i), WIDTH - PAD - 1), PAD + TITLE_H, 1, height - PAD * 2 - TITLE_H)
  }

  ctx.fillStyle = MUTED
  ctx.font = `400 11px ${SANS}`
  ctx.textAlign = 'right'
  for (let hour = startHour; hour <= endHour; hour++) {
    // La última etiqueta va arriba de su línea para que no se corte.
    ctx.fillText(`${hour}:00`, PAD + HOUR_COL - 7, rowY(hour * 60) + (hour === endHour ? -13 : 4))
  }

  ctx.textAlign = 'left'
  for (const block of blocks) {
    const i = dias.indexOf(block.dia)
    drawBlock(
      ctx,
      block,
      {
        x: colX(i) + block.left * colW + 3,
        y: rowY(block.inicio) + 1,
        w: block.width * colW - 5,
        h: rowY(block.fin) - rowY(block.inicio) - 2,
      },
      getCourseColor(block.courseId, orderedCourseIds),
      courseNames[block.courseId] ?? block.nombre,
    )
  }

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No se pudo generar la imagen'))), 'image/png'),
  )
}
