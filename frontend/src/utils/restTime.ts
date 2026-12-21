// Waktu istirahat: 12:00–13:00 (Shift 1) dan 00:00–01:00 (Shift 2), jam lokal project.
// Dipakai laporan antrian untuk menghitung "Durasi without Rest Time" (lama istirahat yang tumpang tindih dengan durasi dikurangkan).
import { toLocal } from './time'

/** Jam mulai istirahat (jam lokal); tiap istirahat 1 jam. */
const REST_START_HOURS = [0, 12]

/** Detik istirahat yang berada di dalam rentang [startIso, endIso]. */
export function restSecondsBetween(startIso: string, endIso: string): number {
  const from = new Date(startIso).getTime()
  const to = new Date(endIso).getTime()
  if (!(to > from)) return 0
  const first = toLocal(startIso).startOf('day')
  let total = 0
  // hari lokal dari hari mulai sampai hari selesai (+1 hari cadangan bila rentang melewati tengah malam)
  for (let day = first, i = 0; day.valueOf() <= to && i < 10; day = day.add(1, 'day'), i++) {
    for (const h of REST_START_HOURS) {
      const rs = day.add(h, 'hour').valueOf()
      const re = rs + 3600_000
      total += Math.max(0, Math.min(re, to) - Math.max(rs, from)) / 1000
    }
  }
  return total
}
