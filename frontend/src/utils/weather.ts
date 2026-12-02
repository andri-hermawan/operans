// Kejadian hujan / jalan licin yang sedang berlangsung (jam Start terisi, Stop kosong) → area peta yang diberi animasi.
import type { RainSlipperyLog } from '@/types/daily.types'

import { hhmm } from './time'

export type WeatherKind = 'rain' | 'wait_slippery' | 'slippery'

/**
 * Jenis yang ditampilkan di peta, urut dari yang paling berbahaya (menentukan warna area bila ada beberapa kejadian).
 * wait_slippery tidak diinput lagi di form, jadi tidak dianimasikan (kejadiannya tidak akan bisa diberi Stop).
 */
export const WEATHER_KINDS: readonly WeatherKind[] = ['slippery', 'rain']

export const WEATHER_LABEL: Record<WeatherKind, string> = { rain: 'Rain', wait_slippery: 'Wait Slippery', slippery: 'Slippery' }
export const WEATHER_ICON: Record<WeatherKind, string> = { rain: '🌧️', wait_slippery: '⏳', slippery: '⚠️' }

/** Lokasi Rain & Slippery disimpan sebagai nama area dipisah koma. */
export const LOCATION_SEP = ', '

export interface WeatherArea {
  /** Jenis kejadian yang sedang berlangsung di area ini, urut WEATHER_KINDS. */
  kinds: WeatherKind[]
  /** Jam Start paling awal per jenis (ISO). */
  since: Partial<Record<WeatherKind, string>>
}

const STARTS: Record<WeatherKind, [start: keyof RainSlipperyLog, stop: keyof RainSlipperyLog]> = {
  rain: ['rain_start_at', 'rain_stop_at'],
  wait_slippery: ['wait_slippery_start_at', 'wait_slippery_stop_at'],
  slippery: ['slippery_start_at', 'slippery_stop_at'],
}

/** nama area → kejadian yang sedang berlangsung. Area yang namanya tidak ada di peta tidak berpengaruh. */
export function activeWeatherAreas(rows: RainSlipperyLog[]): Map<string, WeatherArea> {
  const out = new Map<string, WeatherArea>()
  for (const r of rows) {
    const names = (r.location ?? '').split(',').map((n) => n.trim()).filter(Boolean)
    for (const kind of WEATHER_KINDS) {
      const [startKey, stopKey] = STARTS[kind]
      const start = r[startKey] as string | null
      if (!start || r[stopKey]) continue // belum mulai, atau sudah selesai
      for (const name of names) {
        const a = out.get(name) ?? { kinds: [], since: {} }
        if (!a.kinds.includes(kind)) a.kinds.push(kind)
        const prev = a.since[kind]
        if (!prev || start < prev) a.since[kind] = start
        out.set(name, a)
      }
    }
  }
  for (const a of out.values()) a.kinds.sort((x, y) => WEATHER_KINDS.indexOf(x) - WEATHER_KINDS.indexOf(y))
  return out
}

/** "Rain since 08:15 · Slippery since 09:00" */
export const weatherText = (a: WeatherArea): string =>
  a.kinds.map((k) => `${WEATHER_LABEL[k]} since ${hhmm(a.since[k] ?? null) ?? '-'}`).join(' · ')
