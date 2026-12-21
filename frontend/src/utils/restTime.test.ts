import { describe, expect, it } from 'vitest'

import { restSecondsBetween } from './restTime'
import { toLocal } from './time'

// ISO dari jam lokal project pada tanggal tertentu
const at = (hm: string, day = '2026-12-21') => toLocal(`${day}T00:00:00Z`).startOf('day').add(Number(hm.slice(0, 2)), 'hour').add(Number(hm.slice(3)), 'minute').toISOString()

describe('restSecondsBetween', () => {
  it('di luar istirahat = 0', () => expect(restSecondsBetween(at('08:00'), at('09:30'))).toBe(0))
  it('menutup seluruh istirahat siang = 3600', () => expect(restSecondsBetween(at('11:30'), at('13:30'))).toBe(3600))
  it('sebagian tumpang tindih', () => expect(restSecondsBetween(at('12:30'), at('14:00'))).toBe(1800))
  it('istirahat tengah malam shift 2', () => expect(restSecondsBetween(at('23:30'), at('00:30', '2026-12-22'))).toBe(1800))
})
