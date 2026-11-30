// Record / Upload → Transaction → Rain & Slippery.
import { rainSlipperyApi } from '@/services/api/daily.api'
import { getZones } from '@/services/api/zone.api'
import type { CrudConfig } from '@/types/crud.types'
import type { RainSlipperyLog } from '@/types/daily.types'
import { hhmm } from '@/utils/time'
import { LOCATION_SEP } from '@/utils/weather'
import CrudPage from '@/components/crud/CrudPage'
import { dailyCrud, dailyDefaults, dailyFilters, dailyToForm, dateShiftUnitFields } from '@/components/crud/dailyConfig'
import { col } from '@/components/table/columns'

const rainSlipperyCrud = dailyCrud(rainSlipperyApi)

// Location = satu atau lebih segment (nama area peta) yang dipilih; disimpan sebagai teks dipisah koma.
const SEP = LOCATION_SEP
const segmentOptions = {
  key: 'zone-segments',
  load: async (pid: string) => {
    const names = (await getZones(pid)).features.map((f) => f.properties.name?.trim()).filter(Boolean) as string[]
    return [...new Set(names)].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).map((n) => ({ value: n, label: n }))
  },
}
const joinLocation = (p: Record<string, unknown>) => ({ ...p, location: Array.isArray(p.location) ? (p.location as string[]).join(SEP) : p.location })
// Total jam yang tampil di form adalah hasil hitung jam lama. Bila jam Start/Stop diubah (atau Stop dikosongkan) dan
// total tidak diedit tangan, total tidak dikirim supaya server menghitung ulang (kosong bila Stop belum ada).
const timePairs = [
  ['rain_start', 'rain_stop', 'rain_hours', 'rain_start_at', 'rain_stop_at'],
  ['wait_slippery_start', 'wait_slippery_stop', 'wait_slippery_hours', 'wait_slippery_start_at', 'wait_slippery_stop_at'],
  ['slippery_start', 'slippery_stop', 'slippery_hours', 'slippery_start_at', 'slippery_stop_at'],
] as const
const dropStaleHours = (row: RainSlipperyLog, p: Record<string, unknown>) => {
  const out = { ...p }
  for (const [start, stop, hours, startAt, stopAt] of timePairs) {
    const timesChanged = (p[start] ?? undefined) !== hhmm(row[startAt]) || (p[stop] ?? undefined) !== hhmm(row[stopAt])
    const hoursEdited = (p[hours] ?? null) !== (row[hours] ?? null)
    if (timesChanged && !hoursEdited) delete out[hours]
  }
  return out
}

const whenEditing =(_values: Record<string, unknown>, mode: 'create' | 'edit') => mode === 'edit'

const rainSlipperyConfig: CrudConfig<RainSlipperyLog> = {
  title: 'Rain & Slippery',
  subtitle: 'Saat hujan / licin mulai, Tambah data dengan jam Start saja. Setelah selesai, Edit baris itu untuk mengisi Stop dan Rain Fall.',
  resource: 'daily',
  rowKey: 'id',
  queryKey: 'rain-slippery-logs',
  filters: dailyFilters,
  defaultFilters: dailyDefaults,
  list: rainSlipperyCrud.list,
  columns: [
    col.rowNo(),
    col.plainDate('operational_date', 'Date'),
    col.text('shift_name', 'Shift'),
    col.text('location', 'Location', { mobile: 'title' }),
    col.clock('rain_start_at', 'Start Rain'),
    col.clock('rain_stop_at', 'Stop Rain'),
    col.number('rain_hours', 'Total Rain', 2),
    col.clock('wait_slippery_start_at', 'Start Wait Slippery', { mobile: 'hide' }),
    col.clock('wait_slippery_stop_at', 'Stop Wait Slippery', { mobile: 'hide' }),
    col.number('wait_slippery_hours', 'Total Wait Slippery', 2, { mobile: 'hide' }),
    col.clock('slippery_start_at', 'Start Slippery', { mobile: 'hide' }),
    col.clock('slippery_stop_at', 'Stop Slippery', { mobile: 'hide' }),
    col.number('slippery_hours', 'Total Slippery', 2),
    col.number('rainfall_mm', 'Rain Fall (mm)', 2),
  ],
  form: {
    width: 720,
    fields: [
      ...dateShiftUnitFields.slice(0, 2),
      { name: 'location', label: 'Location (Segment)', type: 'multiSelect', options: segmentOptions, placeholder: 'Pilih satu atau lebih segment' },
      // Saat kejadian mulai (Tambah) cukup isi jam Start. Stop, total jam, dan Rain Fall diisi belakangan lewat Edit.
      // span 'third': Start · Stop · Total berada dalam satu baris.
      { name: 'rain_start', label: 'Start Rain', type: 'time', span: 'third' },
      { name: 'rain_stop', label: 'Stop Rain', type: 'time', span: 'third', visible: whenEditing, help: 'Isi saat hujan berhenti' },
      { name: 'rain_hours', label: 'Total Rain', type: 'number', span: 'third', unit: 'jam', min: 0, max: 24, visible: whenEditing, help: 'Kosong = dihitung otomatis' },
      { name: 'wait_slippery_start', label: 'Start Wait Slippery', type: 'time', span: 'third' },
      { name: 'wait_slippery_stop', label: 'Stop Wait Slippery', type: 'time', span: 'third', visible: whenEditing, help: 'Isi saat tunggu licin selesai' },
      { name: 'wait_slippery_hours', label: 'Total Wait Slippery', type: 'number', span: 'third', unit: 'jam', min: 0, max: 24, visible: whenEditing, help: 'Kosong = dihitung otomatis' },
      { name: 'slippery_start', label: 'Start Slippery', type: 'time', span: 'third' },
      { name: 'slippery_stop', label: 'Stop Slippery', type: 'time', span: 'third', visible: whenEditing, help: 'Isi saat jalan tidak licin lagi' },
      { name: 'slippery_hours', label: 'Total Slippery', type: 'number', span: 'third', unit: 'jam', min: 0, max: 24, visible: whenEditing, help: 'Kosong = dihitung otomatis' },
      { name: 'rainfall_mm', label: 'Rain Fall', type: 'number', span: 'third', unit: 'mm', min: 0, visible: whenEditing, help: 'Isi setelah hujan berhenti' },
    ],
    toForm: (r) => ({
      ...dailyToForm(r),
      location: r.location ? r.location.split(SEP) : [],
      rain_start: hhmm(r.rain_start_at),
      rain_stop: hhmm(r.rain_stop_at),
      wait_slippery_start: hhmm(r.wait_slippery_start_at),
      wait_slippery_stop: hhmm(r.wait_slippery_stop_at),
      slippery_start: hhmm(r.slippery_start_at),
      slippery_stop: hhmm(r.slippery_stop_at),
    }),
    initial: (_c, f) => ({ operational_date: f.date, shift: f.shift }),
    create: (p, ctx) => rainSlipperyCrud.create(joinLocation(p), ctx),
    update: (row, p) => rainSlipperyCrud.update(row, dropStaleHours(row, joinLocation(p))),
  },
  remove: { action: rainSlipperyCrud.remove, label: (r) => `hujan & licin ${r.location ?? r.operational_date}` },
  importType: 'rain-slippery-logs',
  exportName: 'rain_slippery',
}

export default function RainSlipperyPage() {
  return <CrudPage config={rainSlipperyConfig} />
}
