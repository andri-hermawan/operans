// Asal muatan = nama zona kategori "Stock ROM" tempat unit menerima muatan. Aturannya sama dengan layanan IoT
// (nextLoadSource): dicatat selagi unit di Stock ROM dan belum bermuatan, dipertahankan selama loaded, dikosongkan
// saat kembali empty. Dipakai Asset History, yang menelusuri titik per titik; peta live memakai load_source dari server.
import type { Point } from '@/types/telemetry.types'

const STOCK_ROM = 'Stock ROM'

export type LoadSourcePoint = Pick<Point, 'vessel_status' | 'location_category' | 'segment_name'>

/** Asal muatan di setiap titik (urut waktu). null = belum diketahui atau tidak bermuatan. */
export function loadSources(points: LoadSourcePoint[]): (string | null)[] {
  let source: string | null = null
  let prevLoaded = false
  return points.map((p) => {
    if (prevLoaded && p.vessel_status === 'empty') source = null
    if (!prevLoaded && p.location_category === STOCK_ROM && p.segment_name) source = p.segment_name
    if (p.vessel_status === 'loaded' || p.vessel_status === 'empty') prevLoaded = p.vessel_status === 'loaded'
    return source
  })
}
