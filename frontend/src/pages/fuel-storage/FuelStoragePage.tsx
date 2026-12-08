// Fuel Storage — level solar tangki secara real-time (sementara data dummy). Pilih tangki berdasarkan kode equipment.
// Susunan seperti Dashboard bab Alert: kartu informasi berwarna di atas, lalu animasi tangki (kiri) dan aktivitas terkini (kanan).
import { useState } from 'react'
import { Select } from 'antd'
import { ArrowDownToLine, ArrowUpFromLine, Droplets, Equal, Gauge, Ruler, TriangleAlert, type LucideIcon } from 'lucide-react'

import { brand } from '@/utils/colors'
import { formatNumber } from '@/utils/format'
import { volumeAtHeight } from '@/utils/tankVolume'
import PageHeader from '@/components/ui/PageHeader'

import ActivityFeed from './components/ActivityFeed'
import FuelTank, { CRITICAL_PERCENT } from './components/FuelTank'
import styles from './fuelStorage.module.css'
import { activitiesOf, useFuelStorageDummy } from './useFuelStorageDummy'

/** Perubahan isi (liter) antar pembacaan yang masih dianggap diam; di bawah ini = Stabil. */
const STABLE_LITERS = 20

/** Status: Critical bila isi rendah; selain itu arah pergerakan solar (In = masuk, Out = keluar, Stabil = diam). */
const statusOf = (percent: number, changeLiters: number) => {
  if (percent < CRITICAL_PERCENT) return { label: 'Critical', color: brand.danger, icon: TriangleAlert }
  if (changeLiters > STABLE_LITERS) return { label: 'In', color: brand.success, icon: ArrowDownToLine }
  if (changeLiters < -STABLE_LITERS) return { label: 'Out', color: brand.info, icon: ArrowUpFromLine }
  return { label: 'Stabil', color: brand.muted, icon: Equal }
}

interface Stat {
  label: string
  value: string
  unit?: string
  icon: LucideIcon
  color: string
}

export default function FuelStoragePage() {
  const storages = useFuelStorageDummy()
  const [code, setCode] = useState(storages[0].code)
  const storage = storages.find((s) => s.code === code) ?? storages[0]

  const volume = volumeAtHeight(storage.capacity, storage.maxHeight, storage.height)
  const percent = (volume / storage.capacity) * 100
  const previousVolume = volumeAtHeight(storage.capacity, storage.maxHeight, storage.previousHeight)
  const status = statusOf(percent, volume - previousVolume)

  const stats: Stat[] = [
    { label: 'Volume', value: formatNumber(volume, 0), unit: 'L', icon: Droplets, color: brand.primary },
    { label: 'Tinggi', value: formatNumber(storage.height, 0), unit: 'mm', icon: Ruler, color: brand.info },
    { label: 'Terisi', value: formatNumber(percent, 1), unit: '%', icon: Gauge, color: brand.accent },
    { label: 'Status', value: status.label, icon: status.icon, color: status.color },
  ]

  return (
    <div>
      <PageHeader
        title="Fuel Storage"
        subtitle="Level solar tangki. Data contoh (dummy), belum terhubung ke sensor."
        extra={
          <Select
            value={storage.code}
            onChange={setCode}
            options={storages.map((s) => ({ value: s.code, label: s.code }))}
            style={{ width: 180 }}
            aria-label="Equipment code"
          />
        }
      />

      <div className={styles.statGrid}>
        {stats.map(({ icon: Icon, ...s }) => (
          <div key={s.label} className={styles.stat} style={{ background: `${s.color}14`, borderColor: `${s.color}40` }}>
            <span className={styles.statIcon} style={{ background: s.color }}><Icon size={22} /></span>
            <div>
              <div className={styles.statValue} style={{ color: s.color }}>
                {s.value}
                {s.unit && <span className={styles.statUnit}>{s.unit}</span>}
              </div>
              <div className={styles.statLabel}>{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      <div className={styles.body}>
        <section className={styles.panel}>
          <p className={styles.subTitle}>Level tangki</p>
          <FuelTank storage={storage} />
        </section>
        <section className={styles.panel}>
          <p className={styles.subTitle}>Aktivitas terkini</p>
          <ActivityFeed items={activitiesOf(storage.code)} />
        </section>
      </div>
    </div>
  )
}
