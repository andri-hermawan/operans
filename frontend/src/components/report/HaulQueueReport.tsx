// Isi laporan Unloading Cycle Duration (dipakai halaman laporan dan halaman cetak). Data & aturan sama dengan Position History
// (utils/haulCycle.ts): dari unit berhenti di Km 01+000 - 02+000 sampai keluar dari zona Stockpile (segmen Scrapper / Manual).
// Satu unit bisa punya 2–3 ritase dalam satu shift, jadi tabel dikelompokkan per unit (Asset ID) dengan ringkasan di kepala kelompoknya.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Alert, Empty, Progress, Tag } from 'antd'

import { useEquipmentList } from '@/hooks/useEquipments'
import { HAUL_FINDER, useHaulQueueReport, type QueueCycle, type QueueFinder } from '@/hooks/useHaulQueueReport'
import { useShifts } from '@/hooks/useShifts'
import { brand } from '@/utils/colors'
import type { ExcelSheet } from '@/types/excel.types'
import { hasVessel } from '@/utils/equipmentType'
import { downloadExcel } from '@/utils/excel'
import { formatNumber, formatPlainDate, formatTime } from '@/utils/format'
import { formatSeconds } from '@/utils/haulCycle'
import { restSecondsBetween } from '@/utils/restTime'

/** Antrian = unit pernah berhenti (speed 0) di segmen antri; Non Antrian = hanya lewat. */
/** Durasi tanpa istirahat (12:00–13:00 Shift 1, 00:00–01:00 Shift 2). */
const netSeconds = (c: QueueCycle) => Math.max(0, c.seconds - restSecondsBetween(c.start, c.end))

const statusLabel = (c: QueueCycle) => (c.queued ? 'Antrian' : 'Non Antrian')

type ExportRow = { code: string; c: QueueCycle }

/** Teks yang berbeda antar laporan yang memakai tabel ini. */
export interface QueueLabels {
  sheetName: string
  /** judul kolom waktu akhir, mis. "Keluar Zona" */
  endHeader: string
  ongoing: string
  empty: string
}
export const UNLOADING_LABELS: QueueLabels = { sheetName: 'Unloading Cycle Duration', endHeader: 'Keluar Zona', ongoing: 'masih di zona', empty: 'Tidak ada unloading cycle pada tanggal ini' }

export const WEIGHBRIDGE_LABELS: QueueLabels = { sheetName: 'Weighbridge Queue Duration', endHeader: 'Selesai Timbang', ongoing: 'masih antri', empty: 'Tidak ada antrian timbangan pada tanggal ini' }

interface Props {
  /** cara mencari siklus; bawaan = siklus bongkar (Unloading Cycle Duration) */
  finder?: QueueFinder
  labels?: QueueLabels
  date?: string
  shiftCode?: string
  /** id unit yang dipilih; kosong = semua Dump Truck aktif */
  equipmentId?: string
  /** dipanggil saat status memuat berubah (halaman cetak menunggu sampai selesai) */
  onLoadingChange?: (loading: boolean) => void
  /** nama berkas Excel (tanpa .xlsx); kosong di halaman cetak */
  exportName?: string
  /** tombol Export ada di header halaman: komponen ini melaporkan fungsi ekspor & statusnya ke halaman */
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

export default function HaulQueueReport({ finder = HAUL_FINDER, labels = UNLOADING_LABELS, date, shiftCode, equipmentId, onLoadingChange, exportName, onExportState }: Props) {
  const [exporting, setExporting] = useState(false)
  const { data: equipment = [] } = useEquipmentList(false)
  const { data: shifts = [] } = useShifts()

  // unit yang dihitung: Dump Truck (punya status muatan); bila Unit dipilih → hanya unit itu
  const units = useMemo(
    () =>
      equipment
        .filter((e) => (equipmentId ? e.id === equipmentId : hasVessel(e.equipment_type_code)))
        .sort((a, b) => a.equipment_code.localeCompare(b.equipment_code, undefined, { numeric: true })),
    [equipment, equipmentId],
  )
  const { results, done, total, loading } = useHaulQueueReport(date, shiftCode, units, finder)

  // Urut dari "Mulai Antri" paling awal: ritase di dalam unit menurut waktu mulai, dan unit menurut ritase pertamanya
  // (waktu penuh, jadi shift malam yang melewati tengah malam tetap berurutan benar).
  const groups = useMemo(() => {
    const t = (iso: string) => new Date(iso).getTime()
    return units
      .map((u) => results.get(u.id))
      .filter((r) => !!r && r.cycles.length > 0)
      .map((r) => ({ ...r!, cycles: [...r!.cycles].sort((x, y) => t(x.start) - t(y.start)) }))
      .sort((x, y) => t(x.cycles[0].start) - t(y.cycles[0].start) || x.equipment.equipment_code.localeCompare(y.equipment.equipment_code, undefined, { numeric: true }))
  }, [units, results])
  const all = groups.flatMap((g) => g.cycles)
  const sum = all.reduce((s, c) => s + c.seconds, 0)
  const longest = all.reduce((m, c) => Math.max(m, c.seconds), 0)
  const failed = [...results.values()].filter((r) => r.error).length
  const truncated = [...results.values()].some((r) => r.truncated)
  const shiftName = (code: string | null) => (code ? (shifts.find((s) => s.shift_code === code)?.shift_name ?? code) : '-')

  useEffect(() => onLoadingChange?.(loading), [loading, onLoadingChange])

  // Excel: satu baris per ritase (urutan sama dengan tabel); durasi dalam menit (angka) agar bisa dijumlah/dirata-ratakan
  const doExport = async () => {
    if (!exportName) return
    setExporting(true)
    try {
      const rows: ExportRow[] = groups.flatMap((g) => g.cycles.map((c) => ({ code: g.equipment.equipment_code, c })))
      const sheet: ExcelSheet<ExportRow> = {
          name: labels.sheetName,
          rows,
          columns: [
            { header: 'Tanggal Operasional', value: () => formatPlainDate(date) },
            { header: 'Asset ID', value: (r) => r.code },
            { header: 'Shift', value: (r) => shiftName(r.c.shiftCode) },
            { header: 'Mulai Antri', value: (r) => formatTime(r.c.start) },
            { header: 'Lokasi Awal', value: (r) => r.c.startSegment ?? '' },
            { header: labels.endHeader, value: (r) => formatTime(r.c.end) },
            { header: 'Lokasi Akhir', value: (r) => r.c.endSegment ?? '' },
            { header: 'Status', value: (r) => statusLabel(r.c) },
            { header: 'Durasi with Rest Time', value: (r) => formatSeconds(r.c.seconds) },
            { header: 'Durasi with Rest Time (menit)', numFmt: '0.0', value: (r) => Math.round((r.c.seconds / 60) * 10) / 10 },
            { header: 'Durasi without Rest Time', value: (r) => formatSeconds(netSeconds(r.c)) },
            { header: 'Durasi without Rest Time (menit)', numFmt: '0.0', value: (r) => Math.round((netSeconds(r.c) / 60) * 10) / 10 },
            { header: 'Keterangan', value: (r) => (r.c.ongoing ? labels.ongoing : '') },
          ],
      }
      await downloadExcel(exportName, [sheet as ExcelSheet<unknown>])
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
          <div style={{ fontSize: 13, marginBottom: 4 }}>Menghitung antrian per unit… {done} / {total} unit</div>
          <Progress percent={Math.round((done / total) * 100)} showInfo={false} size="small" />
        </div>
      )}
      {failed > 0 && <Alert type="warning" showIcon style={{ marginBottom: 12 }} title={`${failed} unit gagal dimuat datanya; ubah filter atau muat ulang halaman untuk mencoba lagi.`} />}
      {truncated && <Alert type="warning" showIcon style={{ marginBottom: 12 }} title="Data sebagian unit terpotong (terlalu banyak titik); durasi bisa kurang lengkap." />}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 12 }}>
        <Stat label="Unit dengan antrian" value={formatNumber(groups.length)} hint={`dari ${formatNumber(total)} unit dicek`} />
        <Stat label="Total data" value={formatNumber(all.length)} />
        <Stat label="Rata-rata durasi" value={all.length ? formatSeconds(sum / all.length) : '-'} hint="per data" />
        <Stat label="Antrian terlama" value={all.length ? formatSeconds(longest) : '-'} />
      </div>

      {!groups.length ? (
        <div style={{ background: '#fff', border, borderRadius: 12, padding: 32 }}>
          <Empty description={loading ? 'Memuat data…' : labels.empty} />
        </div>
      ) : (
        <div style={{ background: '#fff', border, borderRadius: 12, overflowX: 'auto' }}>
          <table style={{ borderCollapse: 'collapse', width: '100%', fontSize: 13 }}>
            <thead>
              <tr>
                <th style={th}>Asset ID</th>
                <th style={th}>Shift</th>
                <th style={th}>Mulai Antri</th>
                <th style={th}>Lokasi Awal</th>
                <th style={th}>{labels.endHeader}</th>
                <th style={th}>Lokasi Akhir</th>
                <th style={th}>Status</th>
                <th style={{ ...th, textAlign: 'right' }}>Durasi with Rest Time</th>
                <th style={{ ...th, textAlign: 'right' }}>Durasi without Rest Time</th>
              </tr>
            </thead>
            {groups.map((g) => {
              const cs = g.cycles
              return (
                <tbody key={g.equipment.id}>
                  <tr>
                    <td colSpan={9} style={{ ...td, background: '#e5e7eb', fontWeight: 700 }}>
                      {g.equipment.equipment_code}
                    </td>
                  </tr>
                  {cs.map((c) => (
                    <tr key={c.startIdx}>
                      <td style={{ ...td, color: '#64748b' }}>{g.equipment.equipment_code}</td>
                      <td style={td}>{shiftName(c.shiftCode)}</td>
                      <td style={td}>{formatTime(c.start)}</td>
                      <td style={td}>{c.startSegment ?? '-'}</td>
                      <td style={td}>
                        {formatTime(c.end)} {c.ongoing && <Tag color="warning" style={{ marginLeft: 6 }}>{labels.ongoing}</Tag>}
                      </td>
                      <td style={td}>{c.endSegment ?? '-'}</td>
                      <td style={{ ...td, fontWeight: c.queued ? 700 : 400 }}>{statusLabel(c)}</td>
                      <td style={{ ...td, textAlign: 'right', fontWeight: 600 }}>{formatSeconds(c.seconds)}</td>
                      <td style={{ ...td, textAlign: 'right', fontWeight: 600 }}>{formatSeconds(netSeconds(c))}</td>
                    </tr>
                  ))}
                </tbody>
              )
            })}
          </table>
        </div>
      )}
    </>
  )
}
