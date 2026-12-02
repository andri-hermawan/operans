// Data tampilan halaman pemantauan (popup titik/unit).
import type { ReactNode } from 'react'

/** Warna nilai di popup: danger = merah (perlu perhatian), warn = oranye, ok = hijau, info = biru, muted = abu. */
export type InfoTone = 'danger' | 'warn' | 'ok' | 'info' | 'muted'

export interface InfoData {
  time?: string | null
  speed?: number | null
  fuelLiter?: number | null
  fuelPercent?: number | null
  segment?: string | null
  status?: string | null
  vessel?: string | null
  /** Stock ROM tempat muatan diterima; hanya ditampilkan bila vessel = loaded. */
  loadSource?: string | null
  engine?: boolean | null
  operator?: string | null
  lat?: number | null
  lon?: number | null
  extra?: { label: string; value: ReactNode; tone?: InfoTone }[]
}

/** Mode halaman riwayat: posisi atau BBM. */
export type HistoryMode = 'position' | 'fuel'
