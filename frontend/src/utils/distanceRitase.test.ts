import { describe, expect, it } from 'vitest'

import { findDistanceCycles, type RitasePoint } from './distanceRitase'

// satu titik tiap 30 detik; speed 60 km/jam → 0,5 km per titik
const T0 = Date.parse('2026-12-21T00:00:00Z')
const pt = (i: number, segment: string, vessel: 'loaded' | 'empty', speed = 60): RitasePoint => ({
  event_time: new Date(T0 + i * 30_000).toISOString(),
  segment_name: segment,
  vessel_status: vessel,
  speed_kph: speed,
  operator_name: 'Budi',
  shift_code: 'SHIFT_1',
  operational_date: '2026-12-21',
})
const run = (n: number, from: number, segment: string, vessel: 'loaded' | 'empty', speed = 60) => Array.from({ length: n }, (_, k) => pt(from + k, segment, vessel, speed))

describe('findDistanceCycles', () => {
  // Loaded di Km 09+000 - 10+000 → empty (dumping) → kembali loaded di segmen yang sama = 1 cycle, lalu sisa sampai data habis
  const rows = [
    ...run(5, 0, 'Km 09+000 - 10+000', 'loaded'),
    ...run(90, 5, 'Km 12+000 - 13+000', 'loaded'),
    ...run(10, 95, 'Stockpile', 'empty'),
    ...run(90, 105, 'Km 12+000 - 13+000', 'empty'),
    ...run(10, 195, 'Stock ROM UN', 'empty', 0),
    ...run(10, 205, 'Km 09+000 - 10+000', 'loaded'),
    ...run(10, 215, 'Km 12+000 - 13+000', 'loaded'),
  ]
  it('cycle penuh = lokasi & status start/stop sama; sisa di akhir data tidak dihitung', () => {
    const out = findDistanceCycles(rows)
    expect(out).toHaveLength(1)
    expect(out[0]).toMatchObject({ startLocation: 'Km 09+000 - 10+000', endLocation: 'Km 09+000 - 10+000', startStatus: 'loaded', endStatus: 'loaded' })
  })
  it('status berakhir beda (loaded → empty) bukan cycle', () => {
    expect(findDistanceCycles(rows.slice(0, 200))).toEqual([])
  })
})
