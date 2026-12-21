// Cycle Based On Distance untuk BANYAK unit pada satu tanggal laporan. Datanya sama dengan Position History
// (titik telemetry per unit); aturan di utils/distanceRitase.ts. Unit diproses beberapa sekaligus agar tidak membebani server.
//
// Shift laporan ini BERBEDA dari shift project: shift 1 = 06:30–18:30, shift 2 = 18:30–06:30 (hari berikutnya).
// Karena itu data diambil per tanggal operasional yang menyentuh rentang tersebut (maks. 2–3 tanggal) lalu disaring menurut jam.
// NIK & nama operator diambil dari Setting Operator (tanggal operasional + shift + kode unit milik titik awal cycle).
import { useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'

import { operatorApi } from '@/services/api/daily.api'
import { listPoints } from '@/services/api/telemetry.api'
import type { OperatorAssignment } from '@/types/daily.types'
import type { Equipment } from '@/types/equipment.types'
import type { Shift } from '@/types/shift.types'
import type { Point } from '@/types/telemetry.types'
import { CYCLE_SHIFT_HOURS, CYCLE_SHIFT_START, findDistanceCycles, type DistanceCycle } from '@/utils/distanceRitase'
import { dayjs, operationalSlot, PROJECT_TZ } from '@/utils/time'

import { useProjectKey } from './useProjectKey'

const CONCURRENCY = 4

/** Satu baris laporan: cycle + NIK/nama dari Setting Operator. */
export interface CycleRow extends DistanceCycle {
  nik: string | null
}

export interface UnitCycles {
  equipment: Equipment
  cycles: CycleRow[]
  /** segmen tempat unit berada pada data pertama dan terakhir (awal dan akhir periode laporan); null = tidak diketahui */
  startSegment?: string | null
  endSegment?: string | null
  error?: string
  truncated?: boolean
}

/** Rentang waktu laporan [mulai, selesai) menurut shift laporan (urutan 1 = 06:30–18:30, urutan 2 = 18:30–06:30, kosong = 24 jam). */
export function cycleWindow(date: string, shiftCode: string | undefined, shifts: Shift[]) {
  const seq = shiftCode ? shifts.find((s) => s.shift_code === shiftCode)?.sequence : undefined
  const base = dayjs.tz(`${date} ${CYCLE_SHIFT_START}`, 'YYYY-MM-DD HH:mm', PROJECT_TZ)
  const start = base.add(seq && seq > 1 ? (seq - 1) * CYCLE_SHIFT_HOURS : 0, 'hour')
  return { start, end: start.add(seq ? CYCLE_SHIFT_HOURS : 24, 'hour') }
}

/** Tanggal operasional project yang menyentuh rentang laporan. */
function operationalDates(start: dayjs.Dayjs, end: dayjs.Dayjs, shifts: Shift[]): string[] {
  const from = operationalSlot(shifts, start).date
  const to = operationalSlot(shifts, end.subtract(1, 'second')).date
  const out: string[] = []
  for (let d = dayjs(from); !d.isAfter(dayjs(to)); d = d.add(1, 'day')) out.push(d.format('YYYY-MM-DD'))
  return out
}

export function useDistanceRitaseReport(date: string | undefined, shiftCode: string | undefined, units: Equipment[], shifts: Shift[]) {
  const qc = useQueryClient()
  const { pid } = useProjectKey()
  const [state, setState] = useState<{ key: string; results: Map<string, UnitCycles> }>({ key: '', results: new Map() })
  const unitsKey = units.map((u) => u.id).join(',')
  const shiftsKey = shifts.map((s) => `${s.shift_code}${s.sequence}${s.start_time}${s.end_time}`).join(',')
  const runKey = `${pid}|${date}|${shiftCode ?? ''}|${unitsKey}|${shiftsKey}`

  useEffect(() => {
    if (!pid || !date || !units.length || !shifts.length) return
    let cancelled = false
    const queue = [...units]
    const done = new Map<string, UnitCycles>()
    const push = () => !cancelled && setState({ key: runKey, results: new Map(done) })
    const { start, end } = cycleWindow(date, shiftCode, shifts)
    const t0 = start.valueOf()
    const t1 = end.valueOf()
    const dates = operationalDates(start, end, shifts)

    const work = async (assignments: Map<string, OperatorAssignment>, byName: Map<string, OperatorAssignment>) => {
      for (let u = queue.shift(); u && !cancelled; u = queue.shift()) {
        try {
          const code = u.equipment_code.toUpperCase()
          const pages = await Promise.all(
            dates.map((d) =>
              qc.fetchQuery({
                queryKey: [pid, 'haul-queue-points', d, undefined, u.id], // cache sama dengan laporan antrian (semua shift)
                staleTime: 5 * 60_000,
                queryFn: () => listPoints({ date: d, equipmentId: u.id }),
              }),
            ),
          )
          const seen = new Set<number>()
          const rows: Point[] = []
          for (const p of pages.flatMap((r) => r.data ?? [])) {
            const t = new Date(p.event_time).getTime()
            if (p.latitude == null || t < t0 || t >= t1 || seen.has(p.id)) continue
            seen.add(p.id)
            rows.push(p)
          }
          rows.sort((a, b) => new Date(a.event_time).getTime() - new Date(b.event_time).getTime())
          const cycles = findDistanceCycles(rows).map((c): CycleRow => {
            const a = assignments.get(`${code}|${c.operationalDate?.slice(0, 10)}|${c.shiftCode}`) ?? (c.operator ? byName.get(`${code}|${c.operator.toLowerCase()}`) : undefined)
            return { ...c, operator: a?.operator_name ?? c.operator, nik: a?.nik ?? null }
          })
          const named = rows.filter((p) => p.segment_name)
          done.set(u.id, { equipment: u, cycles, startSegment: named[0]?.segment_name ?? null, endSegment: named[named.length - 1]?.segment_name ?? null, truncated: pages.some((r) => r.truncated) })
        } catch (e) {
          done.set(u.id, { equipment: u, cycles: [], error: e instanceof Error ? e.message : 'gagal memuat' })
        }
        push()
      }
    }

    void (async () => {
      // Setting Operator semua tanggal yang relevan (sekali untuk semua unit); gagal memuat tidak menggagalkan laporan
      const assignments = new Map<string, OperatorAssignment>()
      const byName = new Map<string, OperatorAssignment>()
      try {
        const lists = await Promise.all(dates.map((d) => qc.fetchQuery({ queryKey: [pid, 'operator-assignments', d], staleTime: 5 * 60_000, queryFn: () => operatorApi.list(pid, d) })))
        for (const a of lists.flat()) {
          const code = a.equipment_code.toUpperCase()
          assignments.set(`${code}|${a.operational_date}|${a.shift_code}`, a)
          byName.set(`${code}|${a.operator_name.toLowerCase()}`, a)
        }
      } catch {
        /* NIK dikosongkan; nama operator tetap dari telemetri */
      }
      if (!cancelled) await Promise.all(Array.from({ length: Math.min(CONCURRENCY, units.length) }, () => work(assignments, byName)))
    })()
    return () => {
      cancelled = true
    }
    // units dibandingkan menurut isinya (unitsKey), bukan referensi array
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pid, date, shiftCode, unitsKey, shiftsKey, qc, runKey])

  const results = state.key === runKey ? state.results : new Map<string, UnitCycles>()
  return useMemo(
    () => ({ results, done: results.size, total: units.length, loading: results.size < units.length }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state, units.length, runKey],
  )
}
