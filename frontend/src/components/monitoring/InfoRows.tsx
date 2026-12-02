import type { ReactNode } from 'react'

import type { InfoData, InfoTone } from '@/types/monitoring.types'
import { equipmentStatusColor, equipmentStatusLabel, vesselStatusLabel } from '@/utils/colors'
import { formatNumber, formatPercent, formatTime, formatUnit } from '@/utils/format'
import { googleMapsUrl } from '@/utils/map'
import StatusTag from '@/components/ui/StatusTag'

import styles from './monitoring.module.css'

const LOW_FUEL_PERCENT = 20

const toneClass: Record<InfoTone, string> = { danger: styles.toneDanger, warn: styles.toneWarn, ok: styles.toneOk, info: styles.toneInfo, muted: styles.toneMuted }

/** Warna teks status muatan: loaded oranye, empty biru, unknown abu (dibuat berbeda agar mudah dibedakan). */
const vesselTone: Record<string, InfoTone> = { loaded: 'warn', empty: 'info', unknown: 'muted' }

/** Nilai berwarna: merah = perlu perhatian, oranye = bermuatan, hijau = normal, biru = informasi, abu = tidak aktif. */
const Tone = ({ tone, children }: { tone?: InfoTone; children: ReactNode }) =>
  tone ? <span className={toneClass[tone]}>{children}</span> : <>{children}</>

/** Isi popup titik/unit — satu bentuk untuk semua peta. Seluruh teks tooltip berbahasa Inggris; baris informatif (label kiri, nilai kanan). */
export default function InfoRows({ title, d }: { title: ReactNode; d: InfoData }) {
  const lowFuel = d.fuelPercent != null && d.fuelPercent <= LOW_FUEL_PERCENT
  const rows: [string, ReactNode][] = [
    ['Time', d.time ? formatTime(d.time) : undefined],
    ['Operator', d.operator],
    ['Status', d.status ? <StatusTag value={d.status} colors={equipmentStatusColor} labels={equipmentStatusLabel} /> : undefined],
    ['Load', d.vessel ? <Tone tone={vesselTone[d.vessel]}>{vesselStatusLabel[d.vessel] ?? d.vessel}</Tone> : undefined],
    ['Loaded From', d.vessel === 'loaded' && d.loadSource ? <Tone tone="info">{d.loadSource}</Tone> : undefined], // unit kosong tidak menampilkannya
    ['Engine', d.engine == null ? undefined : <Tone tone={d.engine ? 'ok' : 'muted'}>{d.engine ? 'ON' : 'OFF'}</Tone>],
    ['Speed', d.speed == null ? undefined : formatUnit(d.speed, 'km/h')],
    ['Fuel', d.fuelLiter == null ? undefined : <Tone tone={lowFuel ? 'danger' : undefined}>{`${formatNumber(d.fuelLiter, 1)} L · ${formatPercent(d.fuelPercent)}`}</Tone>],
    ['Segment', d.segment ?? undefined],
    ...(d.extra ?? []).map((e) => [e.label, <Tone key={e.label} tone={e.tone}>{e.value}</Tone>] as [string, ReactNode]),
  ]
  const url = googleMapsUrl(d.lat, d.lon)
  return (
    <div className={styles.info}>
      <div className={styles.infoTitle}>{title}</div>
      {rows.filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => (
        <div key={k} className={styles.infoRow}>
          <span>{k}</span>
          <span>{v}</span>
        </div>
      ))}
      {url && <a href={url} target="_blank" rel="noreferrer">Open in Google Maps</a>}
    </div>
  )
}
