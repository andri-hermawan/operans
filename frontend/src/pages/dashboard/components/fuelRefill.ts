// Aturan referensi pengisian fuel (dipakai tabel Dashboard dan halaman cetak PDF).
import { statusRank } from '@/hooks/useDashboardData'
import type { FuelTankRow } from '@/types/dashboard.types'

/** Standar pengisian: sisa fuel di atas batas ini ditunda (belum perlu diisi). */
export const REFILL_MAX_LITER = 70

export const refillAdvice = (liter: number | null) => (liter == null ? '' : liter > REFILL_MAX_LITER ? 'Tunda Isi' : 'Disarankan Isi')

/** Urutan cetak: Tunda Isi, lalu Disarankan Isi, lalu unit tanpa data fuel (WT/FT); di tiap kelompok status lalu sisa terbanyak. */
const group = (r: FuelTankRow) => (r.liter == null ? 2 : r.liter > REFILL_MAX_LITER ? 0 : 1)
export const sortForPrint = (rows: FuelTankRow[]) =>
  [...rows].sort((a, b) => group(a) - group(b) || statusRank(a.status) - statusRank(b.status) || (b.liter ?? -1) - (a.liter ?? -1) || a.code.localeCompare(b.code))
