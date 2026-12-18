import { describe, expect, it } from 'vitest'

import type { HaulPoint } from './haulCycle'
import { findWeighbridgeQueues } from './weighbridgeQueue'

const T0 = Date.parse('2026-12-14T08:00:00Z')
let t = 0
const pt = (segment: string, speed: number): HaulPoint => ({
  event_time: new Date(T0 + 30_000 * t++).toISOString(),
  segment_name: segment,
  location_category: null,
  vessel_status: 'loaded',
  speed_kph: speed,
})
const many = (n: number, segment: string, speed: number) => Array.from({ length: n }, () => pt(segment, speed))
const Q = 'Km 01+000 - 02+000'
const K1 = 'Muatan KM 01+300'
const K0 = 'Jembatan Timbang Km 00'

describe('findWeighbridgeQueues', () => {
  it('berhenti hanya di Muatan KM 01+300 (tanpa speed 0 di Km 01–02): mulai = waktu masuk, bukan speed 0 di Muatan', () => {
    t = 0
    const rows = [...many(4, Q, 20), ...many(2, K1, 0), ...many(2, K1, 25), ...many(4, K0, 3), ...many(3, 'Trase Y', 30)]
    const r = findWeighbridgeQueues(rows)
    expect(r).toHaveLength(1)
    expect(r[0].startIdx).toBe(0)
  })

  it('antri di Km 01–02, lewat Km 01 cepat, selesai saat keluar Km 00', () => {
    t = 0
    const rows = [...many(10, Q, 0), ...many(3, K1, 25), ...many(6, K0, 3), ...many(3, 'Trase X', 30)]
    const r = findWeighbridgeQueues(rows)
    expect(r).toHaveLength(1)
    expect(r[0].startIdx).toBe(0)
    expect(r[0].endIdx).toBe(19) // titik pertama setelah keluar Km 00
    expect(r[0].ongoing).toBe(false)
  })

  it('menimbang di Km 01 (speed < 10): selesai saat keluar Km 01', () => {
    t = 0
    const rows = [...many(4, Q, 0), ...many(5, K1, 4), ...many(4, 'Trase X', 30)]
    const r = findWeighbridgeQueues(rows)
    expect(r).toHaveLength(1)
    expect(r[0].endIdx).toBe(9)
  })

  it('lewat Km 01 speed ≥ 10 tidak menghentikan antrian', () => {
    t = 0
    const rows = [...many(4, Q, 0), ...many(5, K1, 12), ...many(3, 'Trase X', 30), ...many(4, K0, 2), ...many(3, 'Trase Y', 30)]
    const r = findWeighbridgeQueues(rows)
    expect(r).toHaveLength(1)
    expect(r[0].endIdx).toBe(16) // 4 + 5 + 3 + 4 titik sebelumnya
  })

  it('loaded lewat Km 01–02 lancar (tanpa berhenti): tetap dicatat, mulai = waktu masuk', () => {
    t = 0
    const r = findWeighbridgeQueues([...many(5, Q, 20), ...many(5, K0, 2), ...many(3, 'Trase Y', 30)])
    expect(r).toHaveLength(1)
    expect(r[0].startIdx).toBe(0)
    expect(r[0].endIdx).toBe(10)
  })

  it('masih antri di Km 01–02 saat data berakhir (belum sampai timbangan): tampil sebagai ongoing', () => {
    t = 0
    const rows = many(6, Q, 0)
    const r = findWeighbridgeQueues(rows)
    expect(r).toHaveLength(1)
    expect(r[0].ongoing).toBe(true)
    expect(r[0].endIdx).toBe(rows.length - 1)
  })

  it('masuk lancar lalu berhenti: mulai = speed 0 pertama', () => {
    t = 0
    const r = findWeighbridgeQueues([...many(4, Q, 20), ...many(4, Q, 0), ...many(4, K0, 2), ...many(3, 'Trase Y', 30)])
    expect(r).toHaveLength(1)
    expect(r[0].entryIdx).toBe(0)
    expect(r[0].startIdx).toBe(4)
    expect(r[0].endIdx).toBe(12) // titik pertama setelah keluar Km 00
  })

  it('antri lalu menimbang di Muatan KM 01+300 (speed < 10): selesai saat keluar, lokasi akhir segmen itu', () => {
    t = 0
    const r = findWeighbridgeQueues([...many(4, Q, 0), ...many(3, K1, 5), ...many(3, 'Trase X', 30)])
    expect(r).toHaveLength(1)
    expect(r[0].endIdx).toBe(7)
  })

  it('unit empty lewat lancar di Km 01–02 tidak dihitung', () => {
    t = 0
    const empty = many(6, Q, 20).map((p) => ({ ...p, vessel_status: 'empty' }))
    expect(findWeighbridgeQueues([...empty, ...many(4, K0, 2), ...many(3, 'Trase Y', 30)])).toHaveLength(0)
  })

  it('muatan empty ≥ 5 bacaan sebelum tiba di jembatan: dibatalkan', () => {
    t = 0
    const empty = many(6, Q, 20).map((p) => ({ ...p, vessel_status: 'empty' }))
    expect(findWeighbridgeQueues([...many(4, Q, 20), ...empty, ...many(4, K0, 2), ...many(3, 'Trase Y', 30)])).toHaveLength(0)
  })

  it('masih menimbang saat data habis = ongoing', () => {
    t = 0
    const r = findWeighbridgeQueues([...many(4, Q, 0), ...many(5, K0, 2)])
    expect(r).toHaveLength(1)
    expect(r[0].ongoing).toBe(true)
  })

  it('berhenti di Km 01–02 dalam keadaan breakdown tidak dihitung awal antri', () => {
    t = 0
    const bd = many(10, Q, 0).map((p) => ({ ...p, is_breakdown: true }))
    const r = findWeighbridgeQueues([...bd, ...many(4, K0, 2), ...many(3, 'Trase Y', 30)])
    expect(r).toHaveLength(0)
  })

  it('breakdown selesai lalu masih berhenti: antri dihitung sejak bacaan non-breakdown pertama', () => {
    t = 0
    const bd = many(6, Q, 0).map((p) => ({ ...p, is_breakdown: true }))
    const r = findWeighbridgeQueues([...bd, ...many(4, Q, 0), ...many(4, K0, 2), ...many(3, 'Trase Y', 30)])
    expect(r).toHaveLength(1)
    expect(r[0].startIdx).toBe(6)
  })

  it('unit menjadi breakdown di tengah antrian: antrian dibatalkan', () => {
    t = 0
    const bd = many(6, K1, 0).map((p) => ({ ...p, is_breakdown: true }))
    const r = findWeighbridgeQueues([...many(4, Q, 0), ...bd, ...many(4, K0, 2), ...many(3, 'Trase Y', 30)])
    expect(r).toHaveLength(0)
  })

  it('berhenti di Km 01–02 dalam keadaan empty tidak dihitung awal antri', () => {
    t = 0
    const empty = many(10, Q, 0).map((p) => ({ ...p, vessel_status: 'empty' }))
    const r = findWeighbridgeQueues([...empty, ...many(4, K0, 2), ...many(3, 'Trase Y', 30)])
    expect(r).toHaveLength(0)
  })

  it('dua antrian terpisah dalam satu shift', () => {
    t = 0
    const rows = [...many(4, Q, 0), ...many(4, K0, 2), ...many(4, 'Trase Y', 30), ...many(4, Q, 0), ...many(4, K0, 2), ...many(4, 'Trase Y', 30)]
    expect(findWeighbridgeQueues(rows)).toHaveLength(2)
  })
})
