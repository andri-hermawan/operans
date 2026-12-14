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
