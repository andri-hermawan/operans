import { describe, expect, it } from 'vitest'

import type { RainSlipperyLog } from '@/types/daily.types'

import { activeWeatherAreas } from './weather'

const row = (p: Partial<RainSlipperyLog>): RainSlipperyLog => ({
  id: 1, operational_date: '2026-11-30', shift_code: 'SHIFT_1', shift_name: 'Shift 1', location: null,
  rain_start_at: null, rain_stop_at: null, rain_hours: null,
  wait_slippery_start_at: null, wait_slippery_stop_at: null, wait_slippery_hours: null,
  slippery_start_at: null, slippery_stop_at: null, slippery_hours: null, rainfall_mm: null, ...p,
})

describe('activeWeatherAreas', () => {
  it('Start tanpa Stop = berlangsung di setiap segment yang dipilih', () => {
    const a = activeWeatherAreas([row({ location: 'Segment A, Segment B, Segment C', rain_start_at: '2026-11-30T01:00:00Z' })])
    expect([...a.keys()]).toEqual(['Segment A', 'Segment B', 'Segment C'])
    expect(a.get('Segment B')?.kinds).toEqual(['rain'])
  })

  it('Stop terisi = animasi hilang', () => {
    const a = activeWeatherAreas([row({ location: 'Segment A', rain_start_at: '2026-11-30T01:00:00Z', rain_stop_at: '2026-11-30T02:00:00Z' })])
    expect(a.size).toBe(0)
  })

  it('tiga jenis dihitung terpisah dan diurutkan dari yang paling berbahaya', () => {
    const a = activeWeatherAreas([
      row({
        location: 'Segment A',
        rain_start_at: '2026-11-30T01:00:00Z',
        wait_slippery_start_at: '2026-11-30T01:30:00Z', wait_slippery_stop_at: '2026-11-30T02:00:00Z',
        slippery_start_at: '2026-11-30T03:00:00Z',
      }),
    ])
    expect(a.get('Segment A')?.kinds).toEqual(['slippery', 'rain'])
  })

  it('Wait Slippery tidak diinput lagi, jadi tidak dianimasikan', () => {
    const a = activeWeatherAreas([row({ location: 'Segment A', wait_slippery_start_at: '2026-11-30T01:00:00Z' })])
    expect(a.size).toBe(0)
  })

  it('jam Start paling awal dipakai bila ada beberapa baris', () => {
    const a = activeWeatherAreas([
      row({ id: 1, location: 'Segment A', rain_start_at: '2026-11-30T03:00:00Z' }),
      row({ id: 2, location: 'Segment A', rain_start_at: '2026-11-30T01:00:00Z' }),
    ])
    expect(a.get('Segment A')?.since.rain).toBe('2026-11-30T01:00:00Z')
  })

  it('lokasi kosong diabaikan', () => {
    expect(activeWeatherAreas([row({ location: null, rain_start_at: '2026-11-30T01:00:00Z' })]).size).toBe(0)
  })
})
