import { describe, expect, it } from 'vitest'

import { loadSources } from './loadSource'

const pt = (vessel: string | null, category: string | null = null, name: string | null = null) => ({ vessel_status: vessel, location_category: category, segment_name: name })

describe('loadSources', () => {
  it('dicatat di Stock ROM, bertahan saat loaded walau melewati ROM lain dan saat berkedip empty', () => {
    const r = loadSources([
      pt('empty', 'Stock ROM', 'Stock ROM DBU'),
      pt('empty', 'Trase DBU', 'Trase DBU Km 05'),
      pt('loaded', 'Jembatan Timbang', 'Jembatan Timbang DBU'),
      pt('loaded', 'Stock ROM', 'Stock ROM CPM'),
      pt('empty', 'Trase Utama', 'Km 01+000 - 02+000'),
    ])
    expect(r).toEqual(['Stock ROM DBU', 'Stock ROM DBU', 'Stock ROM DBU', 'Stock ROM DBU', 'Stock ROM DBU'])
  })

  it('diganti saat masuk Stock ROM berikutnya', () => {
    expect(loadSources([pt('empty', 'Stock ROM', 'Stock ROM DBU'), pt('loaded'), pt('empty'), pt('empty', 'Stock ROM', 'Stock ROM UN')])).toEqual(['Stock ROM DBU', 'Stock ROM DBU', 'Stock ROM DBU', 'Stock ROM UN'])
  })

  it('titik unknown tidak mengubah status bermuatan sebelumnya', () => {
    const r = loadSources([pt('empty', 'Stock ROM', 'Stock ROM UN'), pt('loaded'), pt('unknown'), pt('empty')])
    expect(r).toEqual(['Stock ROM UN', 'Stock ROM UN', 'Stock ROM UN', 'Stock ROM UN'])
  })

  it('loaded dari awal tanpa pernah di Stock ROM = tidak diketahui', () => {
    expect(loadSources([pt('loaded', 'Trase Utama', 'Km 00+000 - 01+000')])).toEqual([null])
  })
})
