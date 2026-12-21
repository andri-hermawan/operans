// Isi laporan Cycle Based On Distance (dipakai halaman laporan dan halaman cetak). Data sama dengan Position History;
// satu cycle = siklus penuh: start dan stop di segmen yang sama dengan status muatan yang sama (utils/distanceRitase.ts).
// Shift laporan ini: 06:30–18:30 dan 18:30–06:30. Tabel dikelompokkan per unit: segmen awal "(Start)", rincian per cycle, lalu segmen akhir "(End)".
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Alert, Empty, Progress, Tag } from 'antd'

import { useEquipmentList } from '@/hooks/useEquipments'
import { cycleWindow, useDistanceRitaseReport, type CycleRow, type UnitCycles } from '@/hooks/useDistanceRitaseReport'
import { useShifts } from '@/hooks/useShifts'
import { brand } from '@/utils/colors'
import type { ExcelSheet } from '@/types/excel.types'
import type { VesselState } from '@/utils/distanceRitase'
import { hasVessel } from '@/utils/equipmentType'
import { downloadExcel } from '@/utils/excel'
import { formatNumber, formatPlainDate, formatTime } from '@/utils/format'
import { formatSeconds } from '@/utils/haulCycle'
import { restSecondsBetween } from '@/utils/restTime'

/** Baris rincian: satu cycle (c), atau baris penanda awal/akhir (marker) yang hanya berisi lokasi + vessel status. */
type DetailRow = { code: string; nik: string; operator: string; c?: CycleRow; marker?: { side: 'start' | 'end'; segment: string; status: VesselState | null; time: string } }
type SummaryRow = { code: string; nik: string; operator: string; count: number; seconds: number }

interface Props {
  date?: string
  shiftCode?: string
  /** id unit yang dipilih; kosong = semua Dump Truck */
  equipmentId?: string
  onLoadingChange?: (loading: boolean) => void
  /** nama berkas Excel (tanpa .xlsx); kosong di halaman cetak */
  exportName?: string
  onExportState?: (s: { run: () => void; loading: boolean; disabled: boolean }) => void
}

const border = `1px solid ${brand.border}`
const th = { border, padding: '8px 12px', background: '#f1f5f9', fontWeight: 600, textAlign: 'left' as const, whiteSpace: 'nowrap' as const }
const td = { border, padding: '6px 12px', whiteSpace: 'nowrap' as const }

const Stat = ({ label, value, hint }: { label: string; value: string; hint?: string }) => (
  <div style={{ flex: '1 1 180px', background: '#fff', border, borderRadius: 12, padding: '12px 16px' }}>
    <div style={{ fontSize: 12, color: '#64748b' }}>{label}</div>
    <div style={{ fontSize: 22, fontWeight: 700, lineHeight: 1.2 }}>{value}</div>
    {hint && <div style={{ fontSize: 12, color: '#64748b' }}>{hint}</div>}
  </div>
)

const statusLabel = (v: VesselState | null) => v ?? '-'
const VesselTag = ({ v }: { v: VesselState | null }) => (v ? <Tag color={v === 'loaded' ? 'orange' : 'blue'} style={{ marginInlineEnd: 0 }}>{statusLabel(v)}</Tag> : <>-</>)

/** Durasi tanpa istirahat (12:00–13:00 Shift 1, 00:00–01:00 Shift 2). */
const netSeconds = (c: CycleRow) => Math.max(0, c.seconds - restSecondsBetween(c.start, c.end))
const operatorOf = (g: UnitCycles) => g.cycles.find((c) => c.operator)?.operator ?? ''
const nikOf = (g: UnitCycles) => g.cycles.find((c) => c.nik)?.nik ?? ''
const countOf = (g: UnitCycles) => g.cycles.length

/** Rincian satu unit: [segmen awal (Start) pada jam mulai laporan] + cycle-cycle-nya + [segmen akhir (End) pada jam selesai laporan]. */
function detailRows(g: UnitCycles, win?: { start: string; end: string }): DetailRow[] {
  const code = g.equipment.equipment_code
  const nik = nikOf(g)
  const operator = operatorOf(g)
  const first = g.cycles[0]
  const last = g.cycles[g.cycles.length - 1]
  return [
    ...(g.startSegment ? [{ code, nik, operator, marker: { side: 'start' as const, segment: g.startSegment, status: first?.startStatus ?? null, time: win?.start ?? '' } }] : []),
    ...g.cycles.map((c) => ({ code, nik: c.nik ?? '', operator: c.operator ?? '', c })),
    ...(g.endSegment ? [{ code, nik, operator, marker: { side: 'end' as const, segment: g.endSegment, status: last?.endStatus ?? null, time: win?.end ?? '' } }] : []),
  ]
}

export default function DistanceRitaseReport({ date, shiftCode, equipmentId, onLoadingChange, exportName, onExportState }: Props) {
  const [exporting, setExporting] = useState(false)
  const { data: equipment = [] } = useEquipmentList(false)
  const { data: shifts = [] } = useShifts()

  const units = useMemo(
    () =>
      equipment
        .filter((e) => (equipmentId ? e.id === equipmentId : hasVessel(e.equipment_type_code)))
        .sort((a, b) => a.equipment_code.localeCompare(b.equipment_code, undefined, { numeric: true })),
    [equipment, equipmentId],
  )
  const { results, done, total, loading } = useDistanceRitaseReport(date, shiftCode, units, shifts)
  // jam mulai & selesai laporan (06:30 / 18:30 / 06:30) = waktu baris (Start) dan (End); jam selesai dikosongkan bila belum tercapai
  const w = date && shifts.length ? cycleWindow(date, shiftCode, shifts) : undefined
  const win = w && { start: formatTime(w.start.toISOString(), false), end: w.end.isAfter(Date.now()) ? '' : formatTime(w.end.toISOString(), false) }

  // Urut dari jam Start paling awal (waktu penuh, agar shift malam yang melewati tengah malam tetap berurutan benar)
  const groups = useMemo(() => {
    const t = (iso: string) => new Date(iso).getTime()
    return units
      .map((u) => results.get(u.id))
      .filter((r): r is UnitCycles => !!r && r.cycles.length > 0)
      .map((r) => ({ ...r, cycles: [...r.cycles].sort((x, y) => t(x.start) - t(y.start)) }))
      .sort((x, y) => t(x.cycles[0].start) - t(y.cycles[0].start) || x.equipment.equipment_code.localeCompare(y.equipment.equipment_code, undefined, { numeric: true }))
  }, [units, results])
  const all = groups.flatMap((g) => g.cycles)
  const sumNet = all.reduce((s, c) => s + netSeconds(c), 0)
  const failed = [...results.values()].filter((r) => r.error).length
  const truncated = [...results.values()].some((r) => r.truncated)

  useEffect(() => onLoadingChange?.(loading), [loading, onLoadingChange])

  const doExport = async () => {
    if (!exportName) return
    setExporting(true)
    try {
      const rows: DetailRow[] = groups.flatMap((g) => detailRows(g, win))
      const min = (s: number) => Math.round((s / 60) * 10) / 10
      const detail: ExcelSheet<DetailRow> = {
        name: 'Cycle',
        rows,
        columns: [
          { header: 'Tanggal Operasional', value: () => formatPlainDate(date) },
          { header: 'Asset ID', value: (x) => x.code },
          { header: 'NIK', value: (x) => x.nik },
          { header: 'Operator', value: (x) => x.operator },
          { header: 'Start Lokasi', value: (x) => (x.c ? x.c.startLocation : x.marker?.side === 'start' ? `${x.marker.segment} (Start)` : '') },
          { header: 'Start Vessel Status', value: (x) => (x.c ? statusLabel(x.c.startStatus) : x.marker?.side === 'start' ? statusLabel(x.marker.status) : '') },
          { header: 'Start Waktu', value: (x) => (x.c ? formatTime(x.c.start) : x.marker?.side === 'start' ? x.marker.time : '') },
          { header: 'Stop Lokasi', value: (x) => (x.c ? x.c.endLocation : x.marker?.side === 'end' ? `${x.marker.segment} (End)` : '') },
          { header: 'Stop Vessel Status', value: (x) => (x.c ? statusLabel(x.c.endStatus) : x.marker?.side === 'end' ? statusLabel(x.marker.status) : '') },
          { header: 'Stop Waktu', value: (x) => (x.c ? formatTime(x.c.end) : x.marker?.side === 'end' ? x.marker.time : '') },
          { header: 'Durasi with Rest Time', value: (x) => (x.c ? formatSeconds(x.c.seconds) : '') },
          { header: 'Durasi with Rest Time (menit)', numFmt: '0.0', value: (x) => (x.c ? min(x.c.seconds) : '') },
          { header: 'Durasi without Rest Time', value: (x) => (x.c ? formatSeconds(netSeconds(x.c)) : '') },
          { header: 'Durasi without Rest Time (menit)', numFmt: '0.0', value: (x) => (x.c ? min(netSeconds(x.c)) : '') },
          { header: 'Jarak (km)', numFmt: '0.0', value: (x) => (x.c ? Math.round(x.c.km * 10) / 10 : '') },
          { header: 'Cycle', value: (x) => (x.c ? 1 : '') },
        ],
      }
      const summary: ExcelSheet<SummaryRow> = {
        name: 'Total per Unit',
        rows: groups.map((g) => ({
          code: g.equipment.equipment_code,
          nik: nikOf(g),
          operator: operatorOf(g),
          count: countOf(g),
          seconds: g.cycles.reduce((s, c) => s + netSeconds(c), 0),
        })),
        columns: [
          { header: 'Asset ID', value: (x) => x.code },
          { header: 'NIK', value: (x) => x.nik },
          { header: 'Operator', value: (x) => x.operator },
          { header: 'Total Cycle', value: (x) => x.count },
          { header: 'Total Durasi without Rest Time (menit)', numFmt: '0.0', value: (x) => min(x.seconds) },
        ],
      }
      await downloadExcel(exportName, [detail as ExcelSheet<unknown>, summary as ExcelSheet<unknown>])
    } finally {
      setExporting(false)
    }
  }

  const runRef = useRef(doExport)
  useEffect(() => {
    runRef.current = doExport
  })
  const run = useCallback(() => void runRef.current(), [])
  const empty = !groups.length
  useEffect(() => onExportState?.({ run, loading: exporting, disabled: empty || !exportName }), [onExportState, run, exporting, empty, exportName])

  return (
    <>
      {loading && total > 0 && (
        <div style={{ marginBottom: 12, background: '#fff', border, borderRadius: 12, padding: '10px 16px' }}>
          <div style={{ fontSize: 13, marginBottom: 4 }}>Menghitung cycle per unit… {done} / {total} unit</div>
          <Progress percent={Math.round((done / total) * 100)} showInfo={false} size="small" />
        </div>
      )}
      {failed > 0 && <Alert type="warning" showIcon style={{ marginBottom: 12 }} title={`${failed} unit gagal dimuat datanya; ubah filter atau muat ulang halaman untuk mencoba lagi.`} />}
      {truncated && <Alert type="warning" showIcon style={{ marginBottom: 12 }} title="Data sebagian unit terpotong (terlalu banyak titik); cycle bisa kurang lengkap." />}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 12 }}>
        <Stat label="Unit dengan cycle" value={formatNumber(groups.length)} hint={`dari ${formatNumber(total)} unit dicek`} />
        <Stat label="Total cycle" value={formatNumber(all.length)} />
        <Stat label="Rata-rata durasi cycle" value={all.length ? formatSeconds(sumNet / all.length) : '-'} hint="Durasi without Rest Time, per cycle" />
      </div>

      {!groups.length ? (
        <div style={{ background: '#fff', border, borderRadius: 12, padding: 32 }}>
          <Empty description={loading ? 'Memuat data…' : 'Tidak ada cycle lengkap pada tanggal ini'} />
        </div>
      ) : (
        <div style={{ background: '#fff', border, borderRadius: 12, overflowX: 'auto' }}>
          <table style={{ borderCollapse: 'collapse', width: '100%', fontSize: 13 }}>
            <thead>
              <tr>
                <th style={th} rowSpan={2}>Asset ID</th>
                <th style={th} rowSpan={2}>NIK</th>
                <th style={th} rowSpan={2}>Operator</th>
                <th style={{ ...th, textAlign: 'center' }} colSpan={3}>Start</th>
                <th style={{ ...th, textAlign: 'center' }} colSpan={3}>Stop</th>
                <th style={{ ...th, textAlign: 'right' }} rowSpan={2}>Durasi with Rest Time</th>
                <th style={{ ...th, textAlign: 'right' }} rowSpan={2}>Durasi without Rest Time</th>
                <th style={{ ...th, textAlign: 'right' }} rowSpan={2}>Jarak</th>
                <th style={{ ...th, textAlign: 'center' }} rowSpan={2}>Cycle</th>
              </tr>
              <tr>
                <th style={th}>Lokasi</th>
                <th style={th}>Vessel Status</th>
                <th style={th}>Waktu</th>
                <th style={th}>Lokasi</th>
                <th style={th}>Vessel Status</th>
                <th style={th}>Waktu</th>
              </tr>
            </thead>
            {groups.map((g) => (
              <tbody key={g.equipment.id}>
                <tr style={{ background: '#e5e7eb', fontWeight: 700 }}>
                  <td style={td}>{g.equipment.equipment_code}</td>
                  <td style={{ ...td, textAlign: 'right' }} colSpan={11}>Total Cycle</td>
                  <td style={{ ...td, textAlign: 'center' }}>{countOf(g)}</td>
                </tr>
                {detailRows(g, win).map((x, i) => {
                  const c = x.c
                  const m = x.marker
                  return (
                    <tr key={c ? c.startIdx : `m${i}`}>
                      <td style={{ ...td, color: '#64748b' }}>{x.code}</td>
                      <td style={td}>{x.nik || '-'}</td>
                      <td style={td}>{x.operator || '-'}</td>
                      <td style={td}>{c ? c.startLocation : m?.side === 'start' ? `${m.segment} (Start)` : ''}</td>
                      <td style={td}>{c ? <VesselTag v={c.startStatus} /> : m?.side === 'start' && <VesselTag v={m.status} />}</td>
                      <td style={td}>{c ? formatTime(c.start) : m?.side === 'start' ? m.time : ''}</td>
                      <td style={td}>{c ? c.endLocation : m?.side === 'end' ? `${m.segment} (End)` : ''}</td>
                      <td style={td}>{c ? <VesselTag v={c.endStatus} /> : m?.side === 'end' && <VesselTag v={m.status} />}</td>
                      <td style={td}>{c ? formatTime(c.end) : m?.side === 'end' ? m.time : ''}</td>
                      <td style={{ ...td, textAlign: 'right' }}>{c ? formatSeconds(c.seconds) : ''}</td>
                      <td style={{ ...td, textAlign: 'right', fontWeight: 600 }}>{c ? formatSeconds(netSeconds(c)) : ''}</td>
                      <td style={{ ...td, textAlign: 'right' }}>{c ? `${formatNumber(c.km, 1)} km` : ''}</td>
                      <td style={{ ...td, textAlign: 'center' }}>{c ? 1 : ''}</td>
                    </tr>
                  )
                })}
              </tbody>
            ))}
          </table>
        </div>
      )}
    </>
  )
}
