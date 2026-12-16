// Antrian timbangan (Weighbridge Queue Duration): dari unit bermuatan masuk Km 01+000 - 02+000 sampai selesai menimbang.
// Mengikuti Unloading Cycle Duration: masuk, mulai antri (termasuk berhenti di Jembatan Timbang Km 01), pembatalan, dan
// breakdown memakai mesin yang SAMA (queueCycle.ts); yang berbeda hanya titik akhirnya:
//  - Jembatan Timbang Km 00 : tempat menimbang yang wajib; antrian berhenti saat unit keluar dari segmen ini.
//  - Jembatan Timbang Km 01 : speed ≥ 10 = hanya lewat, antrian belum berhenti. Speed < 10 (≥ 2 bacaan berturut-turut)
//             = unit menimbang di sini; antrian berhenti saat unit keluar dari segmen ini.
import { findQueueCycles, QUEUE_ENTRY_SEGMENT, type EndTracker, type HaulCycle, type QueuePoint } from './queueCycle'

export type { QueuePoint }

export const WB_QUEUE_SEGMENT = QUEUE_ENTRY_SEGMENT
export const WB_KM01_SEGMENT = 'Jembatan Timbang Km 01'
export const WB_KM00_SEGMENT = 'Jembatan Timbang Km 00'
/** Di Jembatan Timbang Km 01, speed di bawah angka ini dianggap menimbang (di atasnya hanya lewat). */
export const WB_KM01_WEIGH_SPEED = 10
/** Teks tampilan untuk subjudul laporan. */
export const WB_LABEL = `${WB_QUEUE_SEGMENT} → ${WB_KM00_SEGMENT} (atau ${WB_KM01_SEGMENT} bila menimbang di sana)`

const WEIGH_CONFIRM = 2
const EXIT_CONFIRM = 2

/** Akhir antrian timbangan: tiba di tempat timbang yang dipakai, lalu keluar dari segmen itu. */
function weighbridgeEndTracker(): EndTracker {
  let slow = 0 // bacaan berturut-turut speed < 10 di Jembatan Timbang Km 01
  let weighedKm01 = false
  let km00 = false
  let lastIn = -1 // bacaan terakhir di segmen tempat timbang yang sedang dilalui
  let outside = 0
  let end = -1
  return {
    feed(p, j) {
      const inKm01 = p.segment_name === WB_KM01_SEGMENT
      const inKm00 = p.segment_name === WB_KM00_SEGMENT
      if (inKm01) {
        slow = p.speed_kph != null && p.speed_kph < WB_KM01_WEIGH_SPEED ? slow + 1 : 0
        if (slow >= WEIGH_CONFIRM) weighedKm01 = true
      } else {
        slow = 0
      }
      if (inKm00) km00 = true
      // tempat timbang aktif: Km 00 bila sudah masuk, atau Km 01 bila sudah terbukti menimbang di sana
      const inWeighSegment = (km00 && inKm00) || (!km00 && weighedKm01 && inKm01)
      if (inWeighSegment) {
        lastIn = j
        outside = 0
      } else if (lastIn >= 0 && end < 0) {
        outside++
        if (outside >= EXIT_CONFIRM) end = lastIn + 1
      }
    },
    // "tiba" = sudah di Jembatan Timbang Km 00, atau terbukti menimbang di Km 01. Sebelum itu, berhenti di Km 01 masih
    // dihitung sebagai antri (sama dengan Unloading Cycle Duration).
    get reached() {
      return km00 || weighedKm01
    },
    get lastIn() {
      return lastIn
    },
    get end() {
      return end
    },
  }
}

/** rows harus berurutan menurut waktu. */
export function findWeighbridgeQueues(rows: QueuePoint[]): HaulCycle[] {
  // segmen antri sama dengan Unloading Cycle Duration (Km 01+000 - 02+000 dan Jembatan Timbang Km 01)
  return findQueueCycles(rows, { queueSegments: [WB_QUEUE_SEGMENT, WB_KM01_SEGMENT], newEnd: weighbridgeEndTracker })
}
