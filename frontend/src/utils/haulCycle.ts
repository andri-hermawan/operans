// Siklus antrian hauling: unit bermuatan (loaded) masuk Km 01+000 - 02+000, antri (speed 0), lalu keluar dari
// zona tujuan (kategori Stockpile, segmen Scrapper atau Manual). Antrian terjadi di jalur ini, jadi hanya bagian ini yang dihitung.
//
// Aturan masuk / mulai / batal / breakdown ada di queueCycle.ts (dipakai bersama Weighbridge Queue Duration; dasar
// analisa telemetry_events DT10346 18/11 dan DT10250 14/11, 2026-11-19). Khusus laporan ini:
//  - Akhir  : titik pertama di luar zona tujuan, setelah ≥ 3 bacaan berturut-turut di luar zona (jeda 1 titik
//             "Trase Workshop" di tengah zona tidak dianggap keluar).
//  - Status : keluar zona langsung dihitung sebagai akhir; status empty tidak dicek (sensor muatan baru terbaca
//             empty ±2 menit setelah unit keluar, dan pada beberapa unit tidak pernah terbaca).
import { findQueueCycles, QUEUE_ENTRY_SEGMENT, type EndTracker, type HaulCycle, type HaulPoint, type QueuePoint } from './queueCycle'

export type { HaulCycle, HaulPoint }

export const HAUL_START_SEGMENT = QUEUE_ENTRY_SEGMENT
/** Zona tujuan = kategori zona "Stockpile" DAN segmen Scrapper atau Manual (zona Stockpile lain tidak dihitung). */
export const HAUL_END_CATEGORY = 'Stockpile'
export const HAUL_END_SEGMENTS = ['Scrapper', 'Manual']
/** Teks tampilan untuk judul/subjudul laporan. */
export const HAUL_END_LABEL = `${HAUL_END_CATEGORY} ${HAUL_END_SEGMENTS.join(' / ')}`
export const HAUL_WAIT_SEGMENT = 'Jembatan Timbang Km 01'

const EXIT_CONFIRM = 3

const inEnd = (p: HaulPoint) => p.location_category === HAUL_END_CATEGORY && !!p.segment_name && HAUL_END_SEGMENTS.includes(p.segment_name)

/** Akhir siklus bongkar: tiba di zona tujuan, lalu keluar setelah ≥ 3 bacaan berturut-turut di luar zona. */
function haulEndTracker(): EndTracker {
  let arrived = -1
  let lastIn = -1
  let outside = 0
  let end = -1
  return {
    feed(p, j) {
      if (inEnd(p)) {
        if (arrived < 0) arrived = j
        lastIn = j
        outside = 0
      } else if (arrived >= 0 && end < 0) {
        outside++
        if (outside >= EXIT_CONFIRM) end = lastIn + 1 // jeda 1–2 titik di tengah zona bukan "keluar"
      }
    },
    get reached() {
      return arrived >= 0
    },
    get lastIn() {
      return lastIn
    },
    get end() {
      return end
    },
  }
}

/** rows harus berurutan menurut waktu. Aturan masuk/mulai/batal ada di queueCycle.ts; di sini hanya akhirnya. */
export function findHaulCycles(rows: QueuePoint[]): HaulCycle[] {
  return findQueueCycles(rows, { queueSegments: [HAUL_START_SEGMENT, HAUL_WAIT_SEGMENT], newEnd: haulEndTracker })
}

/** 2242 → "37 mnt 22 dtk"; ≥ 1 jam → "1 j 05 mnt". */
export function formatSeconds(total: number): string {
  const s = Math.round(total)
  if (s < 60) return `${s} dtk`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m} mnt ${String(s % 60).padStart(2, '0')} dtk`
  return `${Math.floor(m / 60)} j ${String(m % 60).padStart(2, '0')} mnt`
}
