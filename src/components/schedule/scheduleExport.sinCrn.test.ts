import { describe, it, expect, vi, afterEach } from 'vitest'
import ExcelJS from 'exceljs'
import { downloadScheduleWorkbook } from './scheduleExport'

describe('downloadScheduleWorkbook: encabezado de la columna de grupo', () => {
  afterEach(() => vi.unstubAllGlobals())

  it.each([
    [false, 'CRNs'],
    [true, 'Grupo'],
  ])('sinCrn=%s -> %s', async (sinCrn, esperado) => {
    let buffer: ArrayBuffer | null = null
    vi.stubGlobal(
      'Blob',
      class {
        constructor(parts: ArrayBuffer[]) {
          buffer = parts[0]
        }
      },
    )
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:test', revokeObjectURL: () => {} })
    vi.stubGlobal('document', { createElement: () => ({ click: () => {} }) })

    const schedules = [{ id: 'a', name: 'Opción A', selectedGroups: {} }]
    await downloadScheduleWorkbook(schedules, {}, {}, [], 'periodo', sinCrn)

    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.load(buffer!)
    expect(workbook.getWorksheet('Opción A')!.getCell(1, 10).value).toBe(esperado)
  })
})
