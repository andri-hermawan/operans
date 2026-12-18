// Antrian timbangan (Weighbridge Queue Duration): dari unit bermuatan berhenti (speed 0) di Km 01+000 - 02+000
// sampai selesai menimbang. Masuk, pembatalan, dan breakdown memakai mesin yang sama dengan Unloading Cycle Duration
// (queueCycle.ts); yang khusus di sini:
//  - Mulai antri : speed 0 (≥ 2 bacaan berturut-turut) di Km 01+000 - 02+000. Unit yang lewat lancar tanpa berhenti
//                  tetap dicatat (mulai = waktu masuk). Berhenti di Muatan KM 01+300 tidak memulai antrian.
//  - Masih berlangsung : unit yang belum sampai tempat timbang / belum keluar saat data berakhir tetap ditampilkan.
//  - Jembatan Timbang Km 00 : tempat menimbang normal; selesai saat unit keluar dari segmen ini.
//  - Muatan KM 01+300       : hanya by case. Speed < 10 (≥ 2 bacaan berturut-turut) = unit menimbang di sini; selesai
//                  saat unit keluar dari segmen ini. Speed ≥ 10 = hanya lewat, antrian belum berhenti.
import { findQueueCycles, QUEUE_ENTRY_SEGMENT, type EndTracker, type HaulCycle, type QueuePoint } from './queueCycle'

export type { QueuePoint }

export const WB_QUEUE_SEGMENT = QUEUE_ENTRY_SEGMENT
export const WB_KM01_SEGMENT = 'Muatan KM 01+300'
export const WB_KM00_SEGMENT = 'Jembatan Timbang Km 00'
/** Di Muatan KM 01+300, speed di bawah angka ini dianggap menimbang (di atasnya hanya lewat). */
export const WB_KM01_WEIGH_SPEED = 10
/** Teks tampilan untuk subjudul laporan. */
export const WB_LABEL = `${WB_QUEUE_SEGMENT} → ${WB_KM00_SEGMENT} (atau ${WB_KM01_SEGMENT} bila menimbang di sana)`

const WEIGH_CONFIRM = 2
const EXIT_CONFIRM = 2

/** Akhir antrian timbangan: tiba di tempat timbang yang dipakai, lalu keluar dari segmen itu. */
function weighbridgeEndTracker(): EndTracker {
  let slow = 0 // bacaan berturut-turut speed < 10 di Muatan KM 01+300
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
  // antrian dimulai oleh speed 0 di Km 01+000 - 02+000 (atau waktu masuk bila lewat lancar); yang masih berlangsung ditampilkan
  return findQueueCycles(rows, { queueSegments: [WB_QUEUE_SEGMENT], newEnd: weighbridgeEndTracker, includePending: true })
}
