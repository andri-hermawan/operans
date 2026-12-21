// Mesin hitung bersama untuk laporan durasi di jalur Km 01+000 - 02+000: Unloading Cycle Duration (haulCycle.ts) dan
// Weighbridge Queue Duration (weighbridgeQueue.ts). Keduanya SAMA dalam hal masuk, mulai antri, pembatalan, dan
// breakdown; yang berbeda hanya TITIK AKHIR (EndTracker) dan segmen yang dianggap tempat antri (queueSegments).
//
//  1. Masuk   : ≥ 3 bacaan berturut-turut di segmen Km 01+000 - 02+000 dengan vessel_status = loaded dan bukan breakdown
//               (sensor muatan sering berkedip loaded/empty; satu bacaan tidak cukup).
//  2. Mulai   : bacaan pertama dari ≥ 2 bacaan speed 0 berturut-turut di segmen antri, SEBELUM unit tiba di tujuan.
//               Bila unit lewat tanpa berhenti, waktu masuk dipakai.
//  3. Akhir   : ditentukan EndTracker (tiba di tujuan lalu keluar darinya).
//  4. Batal   : bacaan empty ≥ 5 berturut-turut sebelum tiba di tujuan (kedipan sensor, bukan muatan sungguhan),
//               lebih dari 12 jam tanpa tiba, atau unit breakdown di tengah perjalanan (berhenti karena rusak).
import type { Point } from '@/types/telemetry.types'

export type HaulPoint = Pick<Point, 'event_time' | 'segment_name' | 'location_category' | 'vessel_status' | 'speed_kph'>
/** Titik telemetry + penanda breakdown unit pada saat itu. */
export type QueuePoint = HaulPoint & { is_breakdown?: boolean | null }

export interface HaulCycle {
  /** indeks pada daftar masukan: mulai antri (speed 0), masuk Km 01–02, dan titik pertama di luar tujuan */
  startIdx: number
  entryIdx: number
  endIdx: number
  start: string
  end: string
  /** durasi = mulai antri → keluar dari tujuan */
  seconds: number
  /** true bila data berakhir saat unit masih di tujuan / belum keluar */
  ongoing: boolean
  /** true = unit pernah berhenti (speed 0) di segmen antri = antrian; false = hanya lewat (awal = waktu masuk) */
  queued: boolean
}

/** Segmen tempat unit mulai dihitung (masuk). */
export const QUEUE_ENTRY_SEGMENT = 'Km 01+000 - 02+000'

const ENTRY_CONFIRM = 3
const STOP_CONFIRM = 2
const EMPTY_ABORT = 5
const MAX_SECONDS = 12 * 3600

/**
 * Pelacak titik akhir. Disuapi tiap bacaan berurutan sejak unit masuk.
 *  - reached : unit sudah tiba di tujuan (setelah ini awal antri tidak dicari lagi dan kedipan empty tidak membatalkan)
 *  - lastIn  : indeks bacaan terakhir yang berada di tujuan (-1 bila belum)
 *  - end     : indeks titik pertama SETELAH keluar dari tujuan; -1 selama belum keluar
 */
export interface EndTracker {
  feed(p: QueuePoint, j: number): void
  readonly reached: boolean
  readonly lastIn: number
  readonly end: number
}

export interface QueueRules {
  /** segmen tempat speed 0 dianggap mulai antri (selalu termasuk QUEUE_ENTRY_SEGMENT) */
  queueSegments: string[]
  /** pelacak akhir baru untuk satu siklus */
  newEnd: () => EndTracker
  /** true = antrian yang belum sampai tujuan saat data berakhir tetap ditampilkan (ongoing, akhir = data terakhir) */
  includePending?: boolean
}

export const secondsBetween = (a: string, b: string) => (new Date(b).getTime() - new Date(a).getTime()) / 1000

/** rows harus berurutan menurut waktu. */
export function findQueueCycles(rows: QueuePoint[], rules: QueueRules): HaulCycle[] {
  const out: HaulCycle[] = []
  // segmen antri selain pintu masuk tidak memutus hitungan "masuk" (unit bisa antri sampai ke segmen itu)
  const neutral = rules.queueSegments.filter((s) => s !== QUEUE_ENTRY_SEGMENT)
  let i = 0
  while (i < rows.length) {
    // 1) masuk: ≥ 3 bacaan loaded berturut-turut di Km 01+000 - 02+000
    let run = 0
    let entry = -1
    for (; i < rows.length; i++) {
      const p = rows[i]
      if (p.segment_name === QUEUE_ENTRY_SEGMENT && p.vessel_status === 'loaded' && !p.is_breakdown) {
        run++
        if (run === ENTRY_CONFIRM) {
          entry = i - ENTRY_CONFIRM + 1
          break
        }
      } else if (!(p.segment_name && neutral.includes(p.segment_name))) {
        run = 0
      }
    }
    if (entry < 0) break

    // 2) ikuti: mulai antri → tiba di tujuan → keluar dari tujuan
    const tracker = rules.newEnd()
    let stop = -1
    let zeroRun = 0
    let emptyRun = 0
    let aborted = false
    for (let j = entry; j < rows.length; i = ++j) {
      const p = rows[j]
      if ((!tracker.reached && secondsBetween(rows[entry].event_time, p.event_time) > MAX_SECONDS) || p.is_breakdown) {
        aborted = true
        break
      }
      // awal antri dicari SEBELUM bacaan ini disuapkan ke pelacak akhir (bacaan di tujuan sendiri bukan antri)
      if (!tracker.reached && stop < 0) {
        if (p.segment_name && rules.queueSegments.includes(p.segment_name) && p.speed_kph === 0) {
          zeroRun++
          if (zeroRun >= STOP_CONFIRM) stop = j - STOP_CONFIRM + 1
        } else {
          zeroRun = 0
        }
      }
      tracker.feed(p, j)
      if (tracker.end >= 0) {
        i = j + 1
        break
      }
      if (!tracker.reached) {
        // masih di jalur menuju tujuan: batalkan bila muatan ternyata kosong (kedipan sensor)
        emptyRun = p.vessel_status === 'empty' ? emptyRun + 1 : 0
        if (emptyRun >= EMPTY_ABORT) {
          aborted = true
          break
        }
      }
    }
    if (aborted) {
      i = Math.max(i, entry + 1) // lanjut mencari masuk berikutnya dari titik ini
      continue
    }
    if (!tracker.reached && !rules.includePending) break // data habis sebelum tiba di tujuan

    const ongoing = tracker.end < 0
    const endIdx = ongoing ? rows.length - 1 : tracker.end
    const startIdx = stop >= 0 ? stop : entry
    out.push({
      startIdx,
      entryIdx: entry,
      endIdx,
      start: rows[startIdx].event_time,
      end: rows[endIdx].event_time,
      seconds: secondsBetween(rows[startIdx].event_time, rows[endIdx].event_time),
      ongoing,
      queued: stop >= 0,
    })
  }
  return out
}
