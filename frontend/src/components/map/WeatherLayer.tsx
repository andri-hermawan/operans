// Animasi hujan / jalan licin di area peta: area yang kejadiannya BELUM diberi jam Stop berdenyut sesuai jenisnya
// dan diberi ikon kecil di tengahnya. Setelah Stop diisi, area itu hilang dari daftar dan animasinya berhenti.
import { useMemo } from 'react'
import L from 'leaflet'
import { GeoJSON, Marker } from 'react-leaflet'

import type { ZoneCollection, ZoneFeature } from '@/types/zone.types'
import { weatherColor } from '@/utils/colors'
import { WEATHER_ICON, weatherText, type WeatherArea } from '@/utils/weather'

import styles from './map.module.css'

const KIND_CLASS = { rain: styles.weatherRain, wait_slippery: styles.weatherWait, slippery: styles.weatherSlippery } as const

export default function WeatherLayer({ zones, areas }: { zones?: ZoneCollection; areas: Map<string, WeatherArea> }) {
  // Peta dasar memakai kanvas (ringan untuk ribuan titik); animasi CSS hanya jalan di SVG, jadi lapisan ini memakai SVG sendiri.
  const renderer = useMemo(() => L.svg(), [])

  const active = useMemo(() => {
    if (!zones || areas.size === 0) return undefined
    const features = zones.features.filter((f) => areas.has(f.properties.name))
    return features.length ? { type: 'FeatureCollection' as const, features } : undefined
  }, [zones, areas])

  // Tengah setiap area (ikon). Dihitung sekali per perubahan daftar area aktif.
  const centers = useMemo(
    () =>
      (active?.features ?? []).map((f) => ({
        id: f.id,
        area: areas.get(f.properties.name)!,
        at: L.geoJSON(f as GeoJSON.Feature).getBounds().getCenter(),
      })),
    [active, areas],
  )

  if (!active) return null
  const signature = [...areas].map(([n, a]) => `${n}:${a.kinds.join('+')}`).join('|')

  return (
    <>
      <GeoJSON
        key={signature}
        data={active as GeoJSON.FeatureCollection}
        style={(f) => {
          const area = areas.get((f as ZoneFeature).properties.name)
          const kind = area?.kinds[0] ?? 'rain' // jenis paling berbahaya menentukan warna
          return { renderer, className: KIND_CLASS[kind], color: weatherColor[kind], fillColor: weatherColor[kind], weight: 3, fillOpacity: 0.4 }
        }}
        onEachFeature={(f, layer) => {
          const p = (f as ZoneFeature).properties
          const area = areas.get(p.name)
          if (area) layer.bindTooltip(`${p.name} — ${weatherText(area)}`, { sticky: true, className: styles.zoneLabel })
        }}
      />
      {centers.map((c) => (
        <Marker
          key={`${signature}|${c.id}`}
          position={c.at}
          interactive={false}
          keyboard={false}
          icon={L.divIcon({
            className: styles.weatherIconWrap,
            html: `<div class="${styles.weatherIcons}">${c.area.kinds.map((k) => `<span class="${styles.weatherIcon}">${WEATHER_ICON[k]}</span>`).join('')}</div>`,
            iconSize: [0, 0],
          })}
        />
      ))}
    </>
  )
}
