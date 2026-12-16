// Durasi antrian hauling untuk BANYAK unit pada satu tanggal operasional (semua shift atau satu shift). Datanya sama dengan Position History
// (titik telemetry per unit) dan memakai aturan yang sama (utils/haulCycle.ts); unit diproses beberapa sekaligus
// agar tidak membebani server, dan hasil tiap unit langsung tampil begitu selesai.
import { useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'

import { listPoints } from '@/services/api/telemetry.api'
import type { Equipment } from '@/types/equipment.types'
import { findHaulCycles, type HaulCycle } from '@/utils/haulCycle'
import { findWeighbridgeQueues, type QueuePoint } from '@/utils/weighbridgeQueue'

import { useProjectKey } from './useProjectKey'

const CONCURRENCY = 4

export interface QueueCycle extends HaulCycle {
  /** kode shift saat mulai antri (mis. S1) */
  shiftCode: string | null
  /** segmen (lokasi) saat hitungan mulai dan saat berhenti (segmen terakhir sebelum keluar; bila masih berjalan = segmen sekarang) */
  startSegment: string | null
  endSegment: string | null
}
export interface UnitQueue {
  equipment: Equipment
  cycles: QueueCycle[]
  error?: string
  truncated?: boolean
}

/** Pencari siklus pada titik telemetry satu unit (urut waktu). `kind` = nama jenis laporan, untuk kunci cache. */
export interface QueueFinder {
  kind: string
  find: (rows: QueuePoint[]) => HaulCycle[]
}
export const HAUL_FINDER: QueueFinder = { kind: 'haul', find: findHaulCycles }
export const WEIGHBRIDGE_FINDER: QueueFinder = { kind: 'weighbridge', find: findWeighbridgeQueues }

export function useHaulQueueReport(date: string | undefined, shiftCode: string | undefined, units: Equipment[], finder: QueueFinder = HAUL_FINDER) {
  const qc = useQueryClient()
  const { pid } = useProjectKey()
  const [state, setState] = useState<{ key: string; results: Map<string, UnitQueue> }>({ key: '', results: new Map() })
  const unitsKey = units.map((u) => u.id).join(',')
  const runKey = `${pid}|${finder.kind}|${date}|${shiftCode ?? ''}|${unitsKey}`

  useEffect(() => {
    if (!pid || !date || !units.length) return
    let cancelled = false
    const queue = [...units]
    const done = new Map<string, UnitQueue>()
    const push = () => !cancelled && setState({ key: runKey, results: new Map(done) })

    const work = async () => {
      for (let u = queue.shift(); u && !cancelled; u = queue.shift()) {
        try {
          const res = await qc.fetchQuery({
            queryKey: [pid, 'haul-queue-points', date, shiftCode, u.id],
            staleTime: 5 * 60_000,
            queryFn: () => listPoints({ date, shift: shiftCode, equipmentId: u.id }),
          })
          const rows = (res.data ?? []).filter((p) => p.latitude != null)
          const cycles = finder.find(rows).map((c) => ({
            ...c,
            shiftCode: rows[c.startIdx].shift_code,
            startSegment: rows[c.startIdx].segment_name,
            endSegment: (c.ongoing ? rows[c.endIdx] : rows[c.endIdx - 1])?.segment_name ?? null,
          }))
          done.set(u.id, { equipment: u, cycles, truncated: res.truncated })
        } catch (e) {
          done.set(u.id, { equipment: u, cycles: [], error: e instanceof Error ? e.message : 'gagal memuat' })
        }
        push()
      }
    }
    void Promise.all(Array.from({ length: Math.min(CONCURRENCY, units.length) }, work))
    return () => {
      cancelled = true
    }
    // units dibandingkan menurut isinya (unitsKey), bukan referensi array
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pid, date, shiftCode, unitsKey, qc, runKey, finder])

  const results = state.key === runKey ? state.results : new Map<string, UnitQueue>()
  return useMemo(
    () => ({ results, done: results.size, total: units.length, loading: results.size < units.length }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state, units.length, runKey],
  )
}
