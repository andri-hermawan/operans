// DATA DUMMY sementara. Nanti diganti data asli: tabel kalibrasi tangki + sensor level dari iot.
import { useEffect, useState } from 'react'

export interface FuelStorage {
  /** Kode equipment tangki. */
  code: string
  /** Kapasitas penuh (liter). */
  capacity: number
  /** Tinggi maksimum cairan = diameter tangki (mm). */
  maxHeight: number
  /** Tinggi cairan sekarang (mm). */
  height: number
  /** Tinggi cairan pada pembacaan sebelumnya (mm); selisihnya menentukan status In / Out / Stabil. */
  previousHeight: number
}

export interface FuelActivity {
  id: number
  /** Jam kejadian (HH:mm). */
  time: string
  /** in = solar masuk tangki (isi ulang); out = solar keluar tangki (diambil unit). */
  type: 'in' | 'out'
  liters: number
}

/** Perubahan tinggi tiap pembacaan (mm): negatif = solar keluar, positif = masuk, 0 = diam. */
const DUMMY_RATE: Record<string, number> = { 'FT-01': -8, 'FT-02': 12, 'FS-03': 0, 'FT-04': -3 }

const BASE: Omit<FuelStorage, 'previousHeight'>[] = [
  { code: 'FT-01', capacity: 40000, maxHeight: 2200, height: 1500 },
  { code: 'FT-02', capacity: 20000, maxHeight: 1800, height: 610 },
  { code: 'FS-03', capacity: 30000, maxHeight: 2000, height: 1850 },
  { code: 'FT-04', capacity: 10000, maxHeight: 1500, height: 200 },
]

const STORAGES: FuelStorage[] = BASE.map((s) => ({ ...s, previousHeight: s.height - DUMMY_RATE[s.code] }))

const ACTIVITIES: FuelActivity[] = [
  { id: 1, time: '10:32', type: 'out', liters: 180 },
  { id: 2, time: '10:05', type: 'out', liters: 410 },
  { id: 3, time: '09:41', type: 'out', liters: 240 },
  { id: 4, time: '08:15', type: 'out', liters: 265 },
  { id: 5, time: '06:12', type: 'in', liters: 8000 },
  { id: 6, time: '05:48', type: 'out', liters: 220 },
]

/** Aktivitas terkini tangki (dummy: sama untuk semua tangki, jumlah keluar disesuaikan kode agar terlihat berbeda). */
export const activitiesOf = (code: string): FuelActivity[] =>
  ACTIVITIES.map((a) => ({ ...a, liters: a.type === 'in' ? a.liters : a.liters + (code.charCodeAt(code.length - 1) % 5) * 10 }))

const TICK_MS = 5000

/** Daftar tangki; tingginya berubah tiap 5 detik supaya animasi level dan status terlihat. */
export function useFuelStorageDummy(): FuelStorage[] {
  const [storages, setStorages] = useState(STORAGES)
  useEffect(() => {
    const timer = setInterval(() => {
      setStorages((list) =>
        list.map((s) => {
          const next = s.height + DUMMY_RATE[s.code]
          // di ujung (hampir kosong / hampir penuh) kembali ke tengah supaya demo tidak berhenti
          const height = next < 40 || next > s.maxHeight * 0.95 ? s.maxHeight * 0.5 : next
          return { ...s, previousHeight: s.height, height }
        }),
      )
    }, TICK_MS)
    return () => clearInterval(timer)
  }, [])
  return storages
}
