// Tipe Dashboard: ringkasan operasi per tanggal operasional + shift.
import type { ShiftPerformanceRow } from './report.types'

/** Baris ringkasan satu unit: kinerja shift + status live + Physical Availability. */
export type DashboardUnitRow = ShiftPerformanceRow & { status: string; pa: number }

/** Satu baris daftar unit di Dashboard (Total Asset, Online, Offline, Not Connected). */
export interface UnitListItem {
  id: string
  code: string
  type: string | null
  /** Status live terakhir: running | idle | stop | offline | breakdown; null = belum pernah terpantau. */
  status: string | null
  /** Waktu data terakhir yang pernah diterima (live), bila ada. */
  lastEventAt: string | null
  /** Lokasi terakhir = nama segmen/zona peta dari data live terakhir; null = belum diketahui. */
  location: string | null
  /** Nama operator dari setting operator (tanggal operasional + shift saat data terakhir); kosong bila tidak ada. */
  operator?: string | null
  /** Status Equipment Activation pada tanggal yang dipilih; kosong bila unit tidak punya catatan aktivasi. */
  activation?: 'active' | 'inactive' | null
  /** Keterangan (description) dari Equipment Activation. */
  remarks?: string | null
}

/** Satu unit di tabel Sisa fuel di tangki (data live terakhir + pemakaian shift terpilih). */
export interface FuelTankRow {
  id: string
  code: string
  type: string | null
  /** running | idle | stop | offline | breakdown */
  status: string
  /** Sisa fuel (liter) dan persen terhadap tangki; null = sensor belum mengirim. */
  liter: number | null
  percent: number | null
  /** Kapasitas tangki (liter), dihitung dari liter ÷ persen; null bila tidak bisa dihitung. */
  capacity: number | null
  /** Waktu data fuel terakhir. */
  lastEventAt: string | null
  location: string | null
  operator: string | null
  /** Sisa fuel di awal shift (liter); null = belum ada data shift ini. */
  startLiter: number | null
  /** Kenaikan (pengisian) dan penurunan (pemakaian) fuel selama tanggal + shift terpilih. */
  filled: number
  used: number
  /** Jam mesin hidup (running + idle) pada shift terpilih, dan konsumsi rata-rata liter per jam = Out ÷ jam; null bila belum ada. */
  engineHours: number
  lph: number | null
  /** km per liter pada shift terpilih (0 = belum ada). */
  burn: number
  /** Jarak tempuh pada tanggal + shift terpilih (km). */
  mileage: number
  /** critical < 15 %, low < 25 %, ok, unknown = tidak ada data fuel. */
  level: 'critical' | 'low' | 'ok' | 'unknown'
}

export interface DashboardKpi {
  units: number
  online: number
  offline: number
  running: number
  ritase: number
  tonnes: number
  /** ton per rit */
  payload: number
  /** Physical Availability % armada */
  pa: number
  /** Utilization % = jam running ÷ jam tersedia */
  utilization: number
  mileage: number
  avgSpeed: number
  fuelUsed: number
  fuelFilled: number
  burn: number
  alerts: number
  breakdownHours: number
}

export interface TimeUsage {
  running: number
  idle: number
  breakdown: number
  /** sisa jam tersedia (stop / tidak ada data) */
  other: number
}

export interface AlertHourRow {
  hour: string
  counts: Record<string, number>
}
