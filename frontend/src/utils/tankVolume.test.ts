import { describe, expect, it } from 'vitest'

import { heightAtVolume, volumeAtHeight } from './tankVolume'

describe('tankVolume', () => {
  it('kosong = 0, setengah tinggi = setengah isi, penuh = kapasitas', () => {
    expect(volumeAtHeight(40000, 2200, 0)).toBeCloseTo(0, 5)
    expect(volumeAtHeight(40000, 2200, 1100)).toBeCloseTo(20000, 3)
    expect(volumeAtHeight(40000, 2200, 2200)).toBeCloseTo(40000, 3)
  })

  it('tidak linear: seperempat tinggi kurang dari seperempat isi', () => {
    expect(volumeAtHeight(40000, 2200, 550)).toBeLessThan(10000)
  })

  it('heightAtVolume adalah kebalikan volumeAtHeight', () => {
    const v = volumeAtHeight(30000, 2000, 700)
    expect(heightAtVolume(30000, 2000, v)).toBeCloseTo(700, 2)
  })
})
